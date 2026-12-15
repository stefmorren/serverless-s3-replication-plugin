jest.mock('@aws-sdk/client-s3', () => ({
  ...jest.requireActual('@aws-sdk/client-s3'),
  S3Client: jest.requireActual('../__mocks__/clients').S3
}))
jest.mock('@aws-sdk/client-iam', () => ({
  ...jest.requireActual('@aws-sdk/client-iam'),
  IAMClient: jest.requireActual('../__mocks__/clients').IAM
}))
jest.mock('@aws-sdk/client-sts', () => ({
  ...jest.requireActual('@aws-sdk/client-sts'),
  STSClient: jest.requireActual('../__mocks__/clients').STS
}))
