const assert = require('node:assert/strict')
const Plugin = require('..')

let schema
const plugin = new Plugin({
  configSchemaHandler: {
    defineCustomProperties (value) { schema = value }
  }
})

assert.ok(schema)
assert.equal(typeof plugin.hooks['after:deploy:deploy'], 'function')
