const { static: serveStatic, Router } = require("express");
const session = require("express-session");
const passport = require("passport");
const { Strategy: DiscordStrategy } = require("discord-strategy");
const fs = require("fs");
const { join } = require("path");

const api = Router();

let config;
try {
  config = require("../dev-config");
} catch {
  config = require("../botconfig");
}

api.use("/", serveStatic(join(__dirname, "..", "assets")));

api.use(
  session({
    secret: config.CookieSecret,
    resave: false,
    saveUninitialized: false,
    proxy: true,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: Boolean(config.CookieSecure),
    },
  })
);

api.use(passport.initialize());
api.use(passport.session());

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((obj, done) => {
  done(null, obj);
});

const oauthEnabled = Boolean(config.ClientID && config.ClientSecret);

if (oauthEnabled) {
  passport.use(
    new DiscordStrategy(
      {
        clientID: config.ClientID,
        clientSecret: config.ClientSecret,
        callbackURL: config.Website + config.CallbackURL,
        scope: config.Scopes || ["identify", "guilds"],
      },
      (accessToken, refreshToken, profile, done) => {
        process.nextTick(() => done(null, profile));
      }
    )
  );

  api.get(
    config.CallbackURL,
    passport.authenticate("discord", {
      failureRedirect: "/",
    }),
    (req, res) => {
      res.redirect("/dashboard");
    }
  );
} else {
  api.get(config.CallbackURL, (req, res) => {
    res
      .status(503)
      .send("Discord OAuth2 is not configured. Set DISCORD_CLIENT_SECRET in .env.");
  });
}

// Mount sub-routes after session/passport so req.user is populated
const routesPath = join(__dirname, "Routes");
if (fs.existsSync(routesPath)) {
  const files = fs.readdirSync(routesPath).filter((f) => f.endsWith(".js"));
  for (const file of files) {
    api.use("/api/" + file.slice(0, -3), require(join(routesPath, file)));
  }
}

api.use("/", require("./routes"));

module.exports = api;
