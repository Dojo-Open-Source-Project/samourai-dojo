# Authentication

Authenticate with the server's API key to receive an access token and a refresh token (JSON Web Tokens).

- For Accounts and PushTX REST requests, pass the access token as the `at` parameter or in the `Authorization: Bearer <access_token>` header.
- For [WebSocket notifications](./WEBSOCKET.md), include the access token in the `at` field of every client message when authentication is mandatory. An HTTP header on the opening handshake does not authenticate subsequent messages.
- Use the refresh token with [POST /auth/refresh](./POST_auth_refresh.md) to obtain a new access token.

Configure authentication in `keys/index.ts`. The following example makes authentication mandatory.

```js
auth: {
  // Name of the authentication strategy used
  // Available values:
  //    null          : No authentication
  //    'localApiKey' : authentication with a shared local api key
  activeStrategy: 'localApiKey',
  mandatory: true,
  // List of available authentication strategies
  strategies: {
    // Authentication with a shared local api key
    localApiKey: {
      apiKeys: ['myAPIKey'],
      adminKey: 'myAdminKey'
    }
  },
  // Configuration of Json Web Tokens
  // used for the management of authorizations
  jwt: {
    // Secret passphrase used by the server to sign the jwt
    // (alphanumeric characters)
    secret: 'myJwtSecret',
    accessToken: {
      // Number of seconds after which the jwt expires
      expires: 900
    },
    refreshToken: {
      // Number of seconds after which the jwt expires
      expires: 7200
    }
  }
},
```

```http request
POST /auth/login
```

The API Key must be passed in the body of the request as an url encoded argument.

## Parameters

- **apikey** - `string` - The API key securing access to the backend

### Example

```http request
POST /auth/login

apikey=myAPIKey
```

#### Success

Status code 200 with JSON response:

```json
{
	"authorizations": {
		"access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJTYW1vdXJhaSBXYWxsZXQgYmFja2VuZCIsInR5cGUiOiJhY2Nlc3MtdG9rZW4iLCJpYXQiOjE1NDQxMDM5MjksImV4cCI6MTU0NDEwNDUyOX0.DDzz0EUEQS8vqdhfUwi_MFhjnSLKZ9nY-P55Yoi0wlI",
		"refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJTYW1vdXJhaSBXYWxsZXQgYmFja2VuZCIsInR5cGUiOiJyZWZyZXNoLXRva2VuIiwiaWF0IjoxNTQ0MTAzOTI5LCJleHAiOjE1NDQxMTExMjl9.6gykKq31WL4Jq7hfmoTwi1fpmBTtAeFb4KjfmSO6l00"
	}
}
```

#### Failure

Status code 401
