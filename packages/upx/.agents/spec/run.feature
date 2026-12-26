@frozen
Feature: upx — the local-first package runner

  # Observability harness: fixtures are spec-owned, not real registry packages.
  # Each fixture bin prints a unique marker so a test can see WHICH path ran; a shim
  # "npx" on PATH prints its own marker, so an assertion that stdout carries the fixture
  # marker (and not the npx marker) proves a direct local/global spawn, and vice versa.
  # Fixture versions are chosen so the ranges below satisfy under node-semver
  # (caret on a 0.0.x version pins the patch, so fixtures use 1.x).

  Background:
    Given a shim "npx" on PATH that prints "NPX-SHIM <args>" and exits 0
    And a local install "tool-a" at version "1.2.3" whose bin "tool-a" prints "TOOL-A-LOCAL <args>"

  # ── Local-first resolution ──

  Scenario: a satisfying local install runs, and npx is not used
    When I run "upx tool-a@^1.0.0 build"
    Then stdout contains "TOOL-A-LOCAL build"
    And stdout does not contain "NPX-SHIM"
    And the exit code is 0

  Scenario: a local install is preferred over a global one when both satisfy
    Given a global install "tool-a" at version "1.9.0" whose bin prints "TOOL-A-GLOBAL"
    When I run "upx tool-a@^1.0.0"
    Then stdout contains "TOOL-A-LOCAL"
    And stdout does not contain "TOOL-A-GLOBAL"

  Scenario: the nearest of two ancestor local installs wins
    # the Background install (cwd node_modules, tool-a@1.2.3 → TOOL-A-LOCAL) is the nearer one
    Given a farther ancestor "node_modules" install "tool-a" at version "1.5.0" whose bin prints "TOOL-A-ANCESTOR"
    When I run "upx tool-a@^1.0.0"
    Then stdout contains "TOOL-A-LOCAL"
    And stdout does not contain "TOOL-A-ANCESTOR"

  # ── Global install ──

  Scenario: a satisfying global install runs when there is no local install
    Given no local install "tool-b"
    And a global install "tool-b" at version "1.4.0" whose bin prints "TOOL-B-GLOBAL <args>"
    When I run "upx tool-b@^1.0.0 unit list"
    Then stdout contains "TOOL-B-GLOBAL unit list"
    And stdout does not contain "NPX-SHIM"

  # ── Range semantics ──

  Scenario Outline: a semver range the installed version satisfies runs locally
    When I run "upx tool-a@<range>"
    Then stdout contains "TOOL-A-LOCAL"
    And stdout does not contain "NPX-SHIM"

    Examples:
      | range   |
      | ^1.0.0  |
      | ~1.2.0  |
      | 1.2.3   |

  Scenario: a bare package with no range matches any installed version
    When I run "upx tool-a"
    Then stdout contains "TOOL-A-LOCAL"
    And stdout does not contain "NPX-SHIM"

  Scenario: a trailing @ with an empty range is treated as bare and matches any installed version
    When I run "upx tool-a@"
    Then stdout contains "TOOL-A-LOCAL"
    And stdout does not contain "NPX-SHIM"

  Scenario: a dist-tag spec goes to npx, and the miss notice names it a dist-tag, not a range being satisfied
    When I run "upx tool-a@next"
    Then stdout contains "NPX-SHIM tool-a@next"
    And stderr contains "upx: no installed tool-a"
    And stderr contains "dist-tag"
    And stderr does not contain "satisfies"

  # ── npx fallback ──

  Scenario: no installed version satisfying the range falls back to npx with a notice
    When I run "upx tool-a@^9.0.0"
    Then stdout contains "NPX-SHIM tool-a@^9.0.0"
    And stderr contains "upx: no installed tool-a satisfies"
    And stderr contains "using npx"

  Scenario: a package installed nowhere falls back to npx with the spec exactly as given
    Given no local install "cowsay"
    And no global install "cowsay"
    When I run "upx cowsay@^1.0.0 hello"
    Then stdout contains "NPX-SHIM cowsay@^1.0.0 hello"

  Scenario: a bare-package miss falls back to npx with the bare spec (no @*)
    Given no local install "cowsay"
    And no global install "cowsay"
    When I run "upx cowsay"
    Then stdout contains "NPX-SHIM cowsay"
    And stdout does not contain "cowsay@"

  Scenario: the fallback passes through a non-zero npx exit code
    Given the shim "npx" exits with code 7 for the given arguments
    When I run "upx tool-a@^9.0.0 build"
    Then stdout contains "NPX-SHIM tool-a@^9.0.0 build"
    And the exit code is 7

  Scenario: a fallback writes nothing into node_modules or the global store
    Given the project's "node_modules" and the "npm root -g" store contents are recorded
    When I run "upx cowsay@^1.0.0"
    Then the project's "node_modules" is unchanged
    And the "npm root -g" store is unchanged

  # ── Transparent passthrough ──

  Scenario: arguments after the package spec are forwarded to the child verbatim
    When I run "upx tool-a@^1.0.0 diff --format json a.feature b.feature"
    Then stdout contains "TOOL-A-LOCAL diff --format json a.feature b.feature"

  Scenario: a bare -- and the arguments after it are forwarded verbatim
    When I run "upx tool-a@^1.0.0 -- --raw x"
    Then stdout contains "TOOL-A-LOCAL -- --raw x"

  Scenario: the child's non-zero exit code becomes upx's exit code
    Given the local "tool-a" bin exits with code 3 for the given arguments
    When I run "upx tool-a@^1.0.0 validate broken.feature"
    Then the exit code is 3

  # ── Bin resolution ──

  Scenario: a package whose executable name differs from the package name resolves its bin
    Given a local install "some-tool" at version "2.0.0" whose only bin is named "st" and prints "ST-BIN"
    When I run "upx some-tool@^2.0.0"
    Then stdout contains "ST-BIN"

  Scenario: a package with multiple bins where one matches the package name resolves that bin
    Given a local install "multi2" at version "1.0.0" declaring bins "x" and "multi2" where "multi2" prints "MULTI2-BIN"
    When I run "upx multi2@^1.0.0"
    Then stdout contains "MULTI2-BIN"

  Scenario: a package declaring multiple bins none matching its name fails loud
    Given a local install "multi" at version "1.0.0" declaring bins "x" and "y"
    When I run "upx multi@^1.0.0"
    Then the exit code is 1
    And stderr contains "error:"
    And stderr contains "multi"

  Scenario: a package that declares no bin fails loud
    Given a local install "nobin" at version "1.0.0" declaring no bin
    When I run "upx nobin@^1.0.0"
    Then the exit code is 1
    And stderr contains "error:"
    And stderr contains "nobin"

  Scenario: a bin without its execute bit runs through the interpreter its shebang names
    Given the local "tool-a" bin is not executable
    And the local "tool-a" bin exits with code 3 for the given arguments
    When I run "upx tool-a@^1.0.0 build --flag"
    Then stdout contains "TOOL-A-LOCAL build --flag"
    And the exit code is 3

  # ── Scoped packages ──

  Scenario: a scoped package resolves on the last @ and runs locally
    Given a local install "@acme/cli" at version "1.2.0" whose bin prints "ACME-CLI <args>"
    When I run "upx @acme/cli@^1.0.0 build"
    Then stdout contains "ACME-CLI build"
    And stdout does not contain "NPX-SHIM"

  # ── Argument boundary ──

  Scenario: a flag after the package spec goes to the child, not to upx
    When I run "upx tool-a@^1.0.0 --help"
    Then stdout contains "TOOL-A-LOCAL --help"
    And stdout does not contain "Usage: upx"

  Scenario: an unknown flag before the package spec fails loud
    When I run "upx --bogus tool-a@^1.0.0"
    Then the exit code is 1
    And stderr contains "--bogus"

  # ── --local-only ──

  Scenario: --local-only runs a satisfying local install, exactly as without the flag
    When I run "upx --local-only tool-a@^1.0.0 build"
    Then stdout contains "TOOL-A-LOCAL build"
    And stdout does not contain "NPX-SHIM"
    And the exit code is 0

  Scenario: --local-only runs a satisfying global install when there is no local install
    Given no local install "tool-b"
    And a global install "tool-b" at version "1.4.0" whose bin prints "TOOL-B-GLOBAL <args>"
    When I run "upx --local-only tool-b@^1.0.0 unit list"
    Then stdout contains "TOOL-B-GLOBAL unit list"
    And stdout does not contain "NPX-SHIM"

  Scenario: --local-only exits 127 with a notice and never invokes npx on a miss
    Given a shim "npx" that fails loudly if invoked
    When I run "upx --local-only definitely-not-installed-pkg@^1"
    Then the exit code is 127
    And stderr contains "upx: no installed definitely-not-installed-pkg"
    And stderr contains "skipped npx (--local-only)"
    And npx is never invoked

  Scenario: a dist-tag spec under --local-only exits 127 without npx
    Given a shim "npx" that fails loudly if invoked
    When I run "upx --local-only tool-a@next"
    Then the exit code is 127
    And stderr contains "upx: no installed tool-a"
    And stderr contains "dist-tag"
    And stderr contains "skipped npx (--local-only)"
    And stderr does not contain "satisfies"
    And npx is never invoked

  Scenario: the global lookup under --local-only makes no registry request
    # npm itself may ask the registry whether npm is out of date, on any command
    Given a shim "npm" that records its "npm_config_update_notifier" setting
    When I run "upx --local-only cowsay@^1"
    Then the exit code is 127
    And the recorded setting is "false"

  Scenario: a --local-only after the package spec is forwarded to the child
    When I run "upx tool-a@^1.0.0 --local-only"
    Then stdout contains "TOOL-A-LOCAL --local-only"

  # ── Extra roots ──

  Scenario: --root runs the copy in a folder that is the package
    Given a folder "plugin" that is the package "tool-p" at version "1.4.0" whose bin prints "TOOL-P-PLUGIN <args>"
    When I run "upx --root plugin tool-p@^1.0.0 build"
    Then stdout contains "TOOL-P-PLUGIN build"
    And the exit code is 0

  Scenario Outline: --root runs the copy in a folder that contains the package
    Given a folder "holds" with the package "<pkg>" at version "1.4.0" in "holds/<pkg>" whose bin prints "HELD <args>"
    When I run "upx --root=holds <pkg>@^1.0.0 build"
    Then stdout contains "HELD build"

    Examples:
      | pkg          |
      | tool-p       |
      | @acme/tool-p |

  Scenario: --root skips a copy whose version does not satisfy the range
    Given a folder "plugin" that is the package "tool-p" at version "1.4.0" whose bin prints "TOOL-P-PLUGIN"
    When I run "upx --root plugin tool-p@^2.0.0"
    Then stdout contains "NPX-SHIM tool-p@^2.0.0"
    And stdout does not contain "TOOL-P-PLUGIN"

  Scenario: --root skips a folder that holds a different package, or does not exist
    Given a folder "plugin" that is the package "other" at version "1.4.0"
    And no folder "absent"
    When I run "upx --local-only --root plugin --root absent tool-p@^1.0.0"
    Then the exit code is 127

  Scenario: a local or global install is preferred over one in an extra root
    Given a folder "holds" with "tool-a" and "tool-b" at version "1.9.0" whose bins print "ROOT"
    And a global install "tool-b" at version "1.4.0" whose bin prints "TOOL-B-GLOBAL"
    When I run "upx --root holds tool-a@^1.0.0" and "upx --root holds tool-b@^1.0.0"
    Then the first stdout contains "TOOL-A-LOCAL"
    And the second stdout contains "TOOL-B-GLOBAL"

  Scenario: --root with no folder fails loud
    When I run "upx --root --local-only tool-a"
    Then the exit code is 1
    And stderr contains "error: --root needs a folder"

  # ── Broken copies ──

  Scenario: a copy whose bin file is missing is skipped with one line, and the next copy runs
    Given the bin file of the local "tool-a" is missing
    And a global install "tool-a" at version "1.9.0" whose bin prints "TOOL-A-GLOBAL <args>"
    When I run "upx tool-a@^1.0.0 build"
    Then stdout contains "TOOL-A-GLOBAL build"
    And stderr is one line that contains "upx: skipped tool-a@1.2.3" and "its bin file is missing"
    And the exit code is 0

  Scenario: broken global and extra-root copies are skipped too, then npx runs
    Given a global install "tool-b" at version "1.4.0" whose bin file is missing
    And a folder "holds" with "tool-b" at version "1.4.0" whose bin file is missing
    When I run "upx --root holds tool-b@^1.0.0 build"
    Then stdout contains "NPX-SHIM tool-b@^1.0.0 build"
    And stderr contains "upx: skipped tool-b@1.4.0" twice

  Scenario: --local-only exits 127 when the only satisfying copy is broken
    Given the bin file of the local "tool-a" is missing
    When I run "upx --local-only tool-a@^1.0.0"
    Then the exit code is 127
    And stderr contains "upx: skipped tool-a@1.2.3"
    And stderr contains "skipped npx (--local-only)"

  Scenario: a broken copy that does not satisfy the range is not mentioned
    Given the bin file of the local "tool-a" is missing
    When I run "upx tool-a@^2.0.0"
    Then stderr does not contain "skipped"

  Scenario: the library skips a broken copy, and returns the line instead of printing it
    Given the bin file of the local "tool-a" is missing
    And a folder "holds" with "tool-a" at version "1.4.0" whose bin prints "HELD"
    When a Node program calls runPackage("tool-a@^1.0.0", { roots: ["holds"] })
    Then stdout contains "HELD"
    And the returned notice contains "upx: skipped tool-a@1.2.3"
    And the library prints nothing

  # ── Library ──

  Scenario: the library resolves and runs a bin with no upx on PATH
    Given no "upx" on PATH
    When a Node program imports "@repobuddy/upx" and calls resolvePackage("tool-a@^1.0.0")
    Then it returns kind "installed" with version "1.2.3", the package folder, and the bin's path
    When it calls runPackage("tool-a@^1.0.0", { args: ["build", "--flag"] })
    Then stdout contains "TOOL-A-LOCAL build --flag"
    And it returns kind "exit" with code 0

  Scenario: the library chooses the copy in an extra root by its version
    Given a folder "plugin" that is the package "tool-p" at version "1.4.0" whose bin prints "TOOL-P-PLUGIN"
    When a Node program calls runPackage("tool-p@^1.0.0", { roots: ["plugin"] })
    Then stdout contains "TOOL-P-PLUGIN"
    When it calls resolvePackage("tool-p@^2.0.0", { roots: ["plugin"] })
    Then it returns kind "missing"

  Scenario: the library runs the copy in an extra root that contains the package
    Given a folder "holds" with the package "tool-p" at version "1.4.0" in "holds/tool-p" whose bin prints "HELD"
    When a Node program calls runPackage("tool-p@^1.0.0", { roots: ["holds"] })
    Then stdout contains "HELD"

  Scenario: the library falls back to npx on a miss, and returns the notice instead of printing it
    When a Node program calls runPackage("cowsay@^1.0.0", { args: ["hi"] })
    Then stdout contains "NPX-SHIM cowsay@^1.0.0 hi"
    And the returned notice contains "using npx"
    And the library prints nothing

  Scenario Outline: a localOnly library miss is 127, with no registry request
    When a Node program calls runPackage("<spec>", { localOnly: true })
    Then it returns kind "exit" with code 127
    And npx is never invoked
    And npm's own update check is turned off for the global lookup

    Examples:
      | spec          |
      | cowsay@^1.0.0 |
      | tool-a@next   |

  Scenario: the library returns a fail-loud error with a non-zero code
    Given a local install "multi" at version "1.0.0" declaring bins "x" and "y"
    When a Node program calls runPackage("multi@^1.0.0")
    Then it returns kind "error" with code 1
    When it calls runPackage("tool-a", { roots: [""] })
    Then it returns kind "error" with code 1

  # ── Fail-loud ──

  Scenario: no package spec fails loud
    When I run "upx"
    Then the exit code is 1
    And stderr contains "error:"
    And stderr contains "package"

  Scenario: an unparseable package spec fails loud
    When I run "upx @@@bad@@@"
    Then the exit code is 1
    And stderr contains "error:"

  # ── Help ──

  Scenario: --help documents the runner
    When I run "upx --help"
    Then the exit code is 0
    And stdout contains "Usage: upx"
    And stdout contains "<pkg>@<range>"
    And stdout contains "npx"

  Scenario: --help documents --local-only and its exit code
    When I run "upx --help"
    Then the exit code is 0
    And stdout contains "--local-only"
    And stdout contains "127"

  Scenario: --help documents --root
    When I run "upx --help"
    Then stdout contains "--root <dir>"
