import express from "express";
import bodyParser from "body-parser";
import pg from "pg";

const app = express();
const port = 3000;

const db = new pg.Client({
  user: "postgres",
  host: "localhost",
  database: "world",
  password: "postgresspassword",
  port: 5432,
});
db.connect();

app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static("public"));

let currentUserId = 1;

const travelerColors = [
  { name: "red", value: "#d96b5f" },
  { name: "orange", value: "#e88f4e" },
  { name: "yellow", value: "#e5b84f" },
  { name: "olive", value: "#9aaa56" },
  { name: "green", value: "#4c9a70" },
  { name: "teal", value: "#39a69a" },
  { name: "blue", value: "#568fbf" },
  { name: "violet", value: "#8876b9" },
  { name: "purple", value: "#ad74a8" },
  { name: "pink", value: "#d77791" },
];
const colorValue = (color) => travelerColors.find((option) => option.name === color)?.value || color;

let users = [
  { id: 1, name: "Angela", color: "teal" },
  { id: 2, name: "Jack", color: "powderblue" },
];

async function checkVisisted() {
  const result = await db.query(
    "SELECT country_code FROM visited_countries JOIN users ON users.id = user_id WHERE user_id = $1; ",
    [currentUserId]
  );
  let countries = [];
  result.rows.forEach((country) => {
    countries.push(country.country_code);
  });
  return countries;
}

async function getCurrentUser() {
  const result = await db.query("SELECT * FROM users");
  users = result.rows;
  return users.find((user) => user.id == currentUserId);
}

app.get("/", async (req, res) => {
  const countries = await checkVisisted();
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    currentUserId = users[0]?.id;
    return res.redirect("/");
  }
  res.render("index.ejs", {
    countries: countries,
    total: countries.length,
    users: users,
    color: currentUser.color,
  });
});
app.post("/add", async (req, res) => {
  const input = req.body["country"];
  const currentUser = await getCurrentUser();

  try {
    const result = await db.query(
      "SELECT country_code FROM countries WHERE LOWER(country_name) LIKE '%' || $1 || '%';",
      [input.toLowerCase()]
    );

    const data = result.rows[0];
    const countryCode = data.country_code;
    try {
      await db.query(
        "INSERT INTO visited_countries (country_code, user_id) VALUES ($1, $2)",
        [countryCode, currentUserId]
      );
      res.redirect("/");
    } catch (err) {
      console.log(err);
    }
  } catch (err) {
    console.log(err);
  }
});

app.post("/user", async (req, res) => {
  if (req.body.add === "new") {
    const allUsers = await db.query("SELECT * FROM users");
    users = allUsers.rows;
    const currentUser = users.find((user) => user.id == currentUserId);
    const usedColors = users.map((user) => colorValue(user.color));
    const availableColors = travelerColors
      .filter((color) => !usedColors.includes(color.value))
      .map((color) => color.name);
    res.render("new.ejs", {
      availableColors,
      defaultColor: availableColors.includes(currentUser?.color) ? currentUser.color : availableColors[0],
    });
  } else {
    currentUserId = req.body.user;
    res.redirect("/");
  }
});

app.post("/new", async (req, res) => {
  const name = req.body.name;
  const color = req.body.color;

  const allUsers = await db.query("SELECT color FROM users");
  const usedColors = allUsers.rows.map((user) => colorValue(user.color));
  const availableColors = travelerColors
    .filter((availableColor) => !usedColors.includes(availableColor.value))
    .map((availableColor) => availableColor.name);
  if (!name?.trim() || !availableColors.includes(color)) {
    const defaultColor = availableColors[0];
    return res.status(400).render("new.ejs", { availableColors, defaultColor, error: !name?.trim() ? "Please enter a name." : "Please choose an available color." });
  }

  const result = await db.query(
    "INSERT INTO users (name, color) VALUES($1, $2) RETURNING *;",
    [name, color]
  );

  const id = result.rows[0].id;
  currentUserId = id;

  res.redirect("/");
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
