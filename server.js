const express = require("express");
const session = require("cookie-session");
const { OAuth2Client } = require("google-auth-library");
require("dotenv").config();

const app = express();

const oauth2Client = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

app.use(
  session({
    name: "session",
    keys: [process.env.SESSION_SECRET],
    maxAge: 24 * 60 * 60 * 1000, // 1 day
  })
);

// Step 1: Redirect to Google Login
app.get("/auth/google", (req, res) => {
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: ["profile", "email"],
  });
  res.redirect(url);
});

// Step 2: Handle Google Callback
app.get("/auth/google/callback", async (req, res) => {
  const code = req.query.code;

  try {
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = require("googleapis").google.oauth2({
      auth: oauth2Client,
      version: "v2",
    });

    const { data } = await oauth2.userinfo.get();

    // Save user data in session
    req.session.user = data;

    // Redirect to profile page instead of sending JSON
    res.redirect("/profile");
  } catch (err) {
    console.error(err);
    res.status(500).send("Authentication failed");
  }
});

// Step 3: Logout
app.get("/logout", (req, res) => {
  req.session = null;
  res.send("Logged out");
});

// Step 4: Protected profile page with friendly HTML
app.get("/profile", (req, res) => {
  if (!req.session.user) return res.status(401).send("Not logged in");
  const user = req.session.user;

  res.send(`
    <h1>Welcome, ${user.name}!</h1>
    <img src="${user.picture}" alt="Profile Picture" style="border-radius:50%;width:100px;height:100px;" />
    <p>Email: ${user.email}</p>
    <a href="/logout">Logout</a>
  `);
});

app.listen(5000, () => {
  console.log("Server running on http://localhost:5000");
});
