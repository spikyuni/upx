// The test fixture for the library: calls one export of the built package, imported by its public
// name, and reports what it returned on stderr. Stdout is left to the child.
import { resolvePackage, runPackage } from '@repobuddy/upx'

const [call, input] = process.argv.slice(2)
const args = JSON.parse(input)
process.stderr.write(JSON.stringify(call === 'runPackage' ? runPackage(...args) : resolvePackage(...args)))
