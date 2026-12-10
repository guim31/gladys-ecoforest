# Security policy

## Reporting a vulnerability

Please do **not** report a security problem in a public issue, pull request or
forum post.

Report it privately through GitHub instead: open the **Security** tab of this
repository, then **Report a vulnerability**.

No such button? Private reporting is not enabled yet: open an issue that only
asks the maintainers for a private contact, without any detail of the problem,
and send the report there.

Include, when you can:

- the version of the integration and of Gladys;
- what an attacker can do, and the steps to reproduce it;
- the log lines that help (remove tokens, passwords and addresses first).

The fix ships as a new version of the integration, and the advisory is
published once users can update.

## Supported versions

Only the latest release receives security fixes: update the integration from
Gladys before reporting a problem.

## Scope

In scope: the code of this repository and the Docker image it publishes.

What the integration holds: the address of the stove, its serial number and
the password of its Wi-Fi module, stored by Gladys in the integration
configuration (the password as a secret field). Nothing is written to `/data`.
The password only leaves the container as the HTTP Basic authentication of the
requests to the stove, on the local network, and never appears in the logs or
in the messages.

Network: the container only talks to Gladys and to the address of the stove.
The module serves a self-signed certificate, accepted without verification as
the Ecoforest app does: someone able to intercept the local network could read
the password. Use it on a network you trust.

Out of scope: Gladys Assistant itself (see its
[security policy](https://github.com/GladysAssistant/Gladys/security/policy)),
the stove and its Wi-Fi module, and the Ecoforest cloud and app.
