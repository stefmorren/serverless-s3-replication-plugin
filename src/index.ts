import type { Serverless } from './types'
import { schema } from './config'
import helper = require('./helper')

class S3ReplicationPlugin {
  hooks
  constructor (public serverless: Serverless, public options?: object) {
    this.hooks = {
      'after:deploy:deploy': () => helper.setupS3Replication(serverless)
    }

    this.serverless.configSchemaHandler.defineCustomProperties(schema)
  }
}

export = S3ReplicationPlugin
