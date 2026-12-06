const { Strategy: JwtStrategy } = require("passport-jwt")

const sessionCookieName = "campusmart_session"

const jwtStrategy = new JwtStrategy(
    {
        jwtFromRequest: req => req.cookies?.[sessionCookieName] ?? null,
        secretOrKeyProvider: (_req, _token, done) => {
            done(null, process.env.JWT_SECRET)
        },
        algorithms: ["HS256"]
    },
    (payload, done) => {
        if (typeof payload.sub !== "string" ||
            typeof payload.email !== "string" ||
            typeof payload.exp !== "number") {
            return done(null, false)
        }

        return done(null, { id: payload.sub, email: payload.email })
    }
)

module.exports = { jwtStrategy, sessionCookieName }