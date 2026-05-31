require("dotenv").config();

const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcrypt");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");

// ================= CONFIG =================
const JWT_SECRET = process.env.JWT_SECRET || "fallback_secret";
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;
const CLIENT_URL = process.env.CLIENT_URL || "http://127.0.0.1:5500/client";


const app = express();

app.use(cors());
app.use(express.json());







// ================= MAIL =================

const transporter =
  nodemailer.createTransport({

    service: "gmail",

    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS
    }

});



// ================= DATABASE =================

const db =
  new sqlite3.Database("./database.db");

db.serialize(() => {

  // USERS

  db.run(`

    CREATE TABLE IF NOT EXISTS users (

      id INTEGER PRIMARY KEY AUTOINCREMENT,

      username TEXT,

      email TEXT UNIQUE,

      password TEXT,

      role TEXT DEFAULT 'user',

      verified INTEGER DEFAULT 0,

      avatar TEXT DEFAULT '',

      created_at DATETIME DEFAULT CURRENT_TIMESTAMP

    )

  `);



  // PRODUCTS

  db.run(`

    CREATE TABLE IF NOT EXISTS products (

      id INTEGER PRIMARY KEY AUTOINCREMENT,

      name TEXT,

      description TEXT,

      price REAL

    )

  `);



  // CART

  db.run(`

    CREATE TABLE IF NOT EXISTS cart (

      id INTEGER PRIMARY KEY AUTOINCREMENT,

      user_id INTEGER,

      product_id INTEGER,

      quantity INTEGER DEFAULT 1

    )

  `);



  // ORDERS

  db.run(`

    CREATE TABLE IF NOT EXISTS orders (

      id INTEGER PRIMARY KEY AUTOINCREMENT,

      user_id INTEGER,

      total REAL,

      payment_method TEXT,

      created_at DATETIME DEFAULT CURRENT_TIMESTAMP

    )

  `);



  // ORDER ITEMS

  db.run(`

    CREATE TABLE IF NOT EXISTS order_items (

      id INTEGER PRIMARY KEY AUTOINCREMENT,

      order_id INTEGER,

      product_name TEXT,

      price REAL,

      quantity INTEGER

    )

  `);

});



// ================= CREATE ADMIN =================

// ================= CREATE ADMIN =================

db.get(
  "SELECT * FROM users WHERE email = ?",
  ["admin@lcs.com"],
  async (err, user) => {

    if (err) {
      console.log("Admin check error:", err.message);
      return;
    }

    if (!user) {

      const hashed =
        await bcrypt.hash("admin123", 10);

      db.run(
        `
        INSERT INTO users
        (username, email, password, role, verified)

        VALUES (?, ?, ?, ?, ?)
        `,
        [
          "admin",
          "admin@lcs.com",
          hashed,
          "admin",
          1
        ],
        function (err) {

          if (err) {
            console.log("Admin create error:", err.message);
            return;
          }

          console.log(
            "Admin created: admin@lcs.com / admin123"
          );
        }
      );

    } else {

      db.run(
        `
        UPDATE users
        SET role = ?,
            verified = ?
        WHERE email = ?
        `,
        [
          "admin",
          1,
          "admin@lcs.com"
        ],
        function (err) {

          if (err) {
            console.log("Admin update error:", err.message);
            return;
          }

          console.log(
            "Admin already exists and is verified."
          );
        }
      );
    }
  }
);

// ================= JWT MIDDLEWARE =================

function authenticateToken(
  req,
  res,
  next
) {

  const authHeader =
    req.headers["authorization"];

  const token =
    authHeader &&
    authHeader.split(" ")[1];

  if (!token) {

    return res.status(401).json({
      error: "Access denied"
    });

  }

  jwt.verify(

    token,

    JWT_SECRET,

    (err, user) => {

      if (err) {

        return res.status(403).json({
          error: "Invalid token"
        });

      }

      req.user = user;

      next();
    }
  );
}



// ================= EMAIL SYSTEM =================

async function sendVerificationEmail(email, token) {
  const verifyLink = `${process.env.CLIENT_URL}/verify.html?token=${token}`;

  await transporter.sendMail({
    from: `"Logo Craft Studio" <${EMAIL_USER}>`,
    to: email,
    subject: "Verify your Logo Craft Studio account",

    html: `
      <div style="
        font-family: Arial, sans-serif;
        background: #081b29;
        padding: 40px;
        color: #ededed;
        
      ">
        <div style="
          max-width: 500px;
          margin: auto;
          background: #112e42;
          padding: 30px;
          border-radius: 14px;
          border: 1px solid #00abf0;
        ">
          <h1 style="color: #00abf0;">
            Logo Craft Studio
          </h1>

          <h2>
            Verify your email address
          </h2>

          <p>
            Thank you for creating an account. Click the button below to verify your email address.
          </p>

          <a
            href="${verifyLink}"
            style="
              display: inline-block;
              margin-top: 20px;
              padding: 14px 24px;
              background: #00abf0;
              color: #081b29;
              text-decoration: none;
              border-radius: 8px;
              font-weight: bold;
            "
          >
            Verify Email
          </a>

          <p style="margin-top: 30px; font-size: 13px; color: #b5b5b5;">
            If the button does not work, copy this link into your browser:
          </p>

          <p style="font-size: 12px; word-break: break-all; color: #00abf0;">
            ${verifyLink}
          </p>
        </div>
      </div>
    `,
  });
}


// ================= SIGNUP =================

app.post("/signup", async (req, res) => {
  const {
    username,
    email,
    password
  } = req.body;

  if (!username || !email || !password) {
    return res.status(400).json({
      error: "All fields are required"
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: "Password must be at least 6 characters"
    });
  }

  try {
    const hashed = await bcrypt.hash(password, 10);

    db.run(
      `
      INSERT INTO users
      (username, email, password, verified)
      VALUES (?, ?, ?, ?)
      `,
      [
        username,
        email,
        hashed,
        0
      ],

      async function (err) {
        if (err) {
          console.log("SIGNUP ERROR:", err.message);

          if (err.message.includes("UNIQUE")) {
            return res.status(400).json({
              error: "User already exists"
            });
          }

          return res.status(500).json({
            error: "Database error"
          });
        }

        const verificationToken = jwt.sign(
          { email },
          JWT_SECRET,
          { expiresIn: "1d" }
        );

        try {
          await sendVerificationEmail(email, verificationToken);

          res.json({
            message: "Account created. Verification email has been sent."
          });

        } catch (mailError) {
          console.log("EMAIL ERROR:", mailError);

          res.status(500).json({
            error: "Account created, but verification email could not be sent."
          });
        }
      }
    );

  } catch (error) {
    console.log(error);

    res.status(500).json({
      error: "Server error"
    });
  }
});



// ================= VERIFY EMAIL =================

app.post("/verify-email", (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({
      error: "Verification token is missing"
    });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(400).json({
        error: "Verification link is invalid or expired"
      });
    }

    db.run(
      `
      UPDATE users
      SET verified = 1
      WHERE email = ?
      `,
      [decoded.email],

      function (err) {
        if (err) {
          return res.status(500).json({
            error: "Database error"
          });
        }

        if (this.changes === 0) {
          return res.status(404).json({
            error: "User not found"
          });
        }

        res.json({
          message: "Email verified successfully"
        });
      }
    );
  });
});



// ================= LOGIN =================

app.post("/login", (req, res) => {

  const {
    email,
    password
  } = req.body;

  db.get(

    "SELECT * FROM users WHERE email = ?",

    [email],

    async (err, user) => {

      if (!user) {

        return res.status(400).json({
          error: "User not found"
        });

      }

      if (user.verified !== 1) {

        return res.status(401).json({
          error: "Please verify your email before logging in"
        });
      }

      const valid =
        await bcrypt.compare(
          password,
          user.password
        );

      if (!valid) {

        return res.status(400).json({
          error: "Wrong password"
        });

      }

      const token =
        jwt.sign(

          {
            id: user.id,
            email: user.email,
            role: user.role
          },

          JWT_SECRET,

          { expiresIn: "7d" }

        );

      res.json({

        token,

        user: {

          id: user.id,

          username: user.username,

          email: user.email,

          role: user.role,

          avatar: user.avatar

        }

      });

    }

  );

});



// ================= PROFILE =================

// GET PROFILE

app.get(

  "/profile/:id",

  authenticateToken,

  (req, res) => {

    db.get(

      `SELECT
        id,
        username,
        email,
        avatar,
        role,
        created_at

       FROM users

       WHERE id = ?`,

      [req.params.id],

      (err, user) => {

        if (err) {

          return res.status(500).json(err);

        }

        res.json(user);

      }

    );

  }

);



// UPDATE PROFILE

app.put(

  "/profile/:id",

  authenticateToken,

  (req, res) => {

    const {
      username,
      avatar
    } = req.body;

    db.run(

      `UPDATE users

       SET
         username = ?,
         avatar = ?

       WHERE id = ?`,

      [
        username,
        avatar,
        req.params.id
      ],

      function (err) {

        if (err) {

          return res.status(500).json(err);

        }

        res.json({
          message:
            "Profile updated"
        });

      }

    );

  }

);



// CHANGE PASSWORD

app.put(

  "/change-password/:id",

  authenticateToken,

  async (req, res) => {

    const {
      oldPassword,
      newPassword
    } = req.body;

    db.get(

      "SELECT * FROM users WHERE id = ?",

      [req.params.id],

      async (err, user) => {

        if (!user) {

          return res.status(404).json({
            error: "User not found"
          });

        }

        const valid =
          await bcrypt.compare(
            oldPassword,
            user.password
          );

        if (!valid) {

          return res.status(400).json({
            error:
              "Wrong old password"
          });

        }

        const hashed =
          await bcrypt.hash(
            newPassword,
            10
          );

        db.run(

          `UPDATE users
           SET password = ?
           WHERE id = ?`,

          [
            hashed,
            req.params.id
          ],

          () => {

            res.json({
              message:
                "Password updated"
            });

          }

        );

      }

    );

  }

);



// ================= PRODUCTS =================

// GET PRODUCTS

app.get("/products", (req, res) => {

  db.all(

    "SELECT * FROM products",

    (err, rows) => {

      if (err) {

        return res.status(500).json({
          error: "Database error"
        });

      }

      res.json(rows);

    }

  );

});



// ADD PRODUCT

app.post(

  "/products",

  authenticateToken,

  (req, res) => {

    if (req.user.role !== "admin") {

      return res.status(403).json({
        error: "Not authorized"
      });

    }

    const {
      name,
      description,
      price
    } = req.body;

    db.run(

      `INSERT INTO products
      (name, description, price)

      VALUES (?, ?, ?)`,

      [
        name,
        description,
        price
      ],

      function(err) {

        if (err) {

          return res.status(500).json(err);

        }

        res.json({
          message:
            "Product added"
        });

      }

    );

  }

);



// DELETE PRODUCT

app.delete(

  "/products/:id",

  authenticateToken,

  (req, res) => {

    if (req.user.role !== "admin") {

      return res.status(403).json({
        error: "Not authorized"
      });

    }

    db.run(

      "DELETE FROM products WHERE id = ?",

      [req.params.id],

      function(err) {

        if (err) {

          return res.status(500).json(err);

        }

        res.json({
          message:
            "Product deleted"
        });

      }

    );

  }

);



// ================= CART =================

// ADD TO CART

app.post("/cart", (req, res) => {

  const {
    user_id,
    product_id
  } = req.body;

  db.get(

    `SELECT *
     FROM cart

     WHERE user_id = ?
     AND product_id = ?`,

    [
      user_id,
      product_id
    ],

    (err, row) => {

      if (row) {

        db.run(

          `UPDATE cart
           SET quantity =
           quantity + 1

           WHERE id = ?`,

          [row.id]

        );

      } else {

        db.run(

          `INSERT INTO cart
          (user_id, product_id, quantity)

          VALUES (?, ?, 1)`,

          [
            user_id,
            product_id
          ]

        );

      }

      res.json({
        message:
          "Cart updated"
      });

    }

  );

});



// GET CART

app.get("/cart/:userId", (req, res) => {

  db.all(

    `SELECT
      cart.product_id,
      products.name,
      products.price,
      cart.quantity

     FROM cart

     JOIN products
     ON cart.product_id = products.id

     WHERE cart.user_id = ?`,

    [req.params.userId],

    (err, rows) => {

      res.json(rows);

    }

  );

});



// REMOVE FROM CART

app.post("/cart/remove", (req, res) => {

  const {
    user_id,
    product_id
  } = req.body;

  db.get(

    `SELECT *
     FROM cart

     WHERE user_id = ?
     AND product_id = ?`,

    [
      user_id,
      product_id
    ],

    (err, row) => {

      if (!row) {

        return res.json({});

      }

      if (row.quantity > 1) {

        db.run(

          `UPDATE cart
           SET quantity =
           quantity - 1

           WHERE id = ?`,

          [row.id]

        );

      } else {

        db.run(

          `DELETE FROM cart
           WHERE id = ?`,

          [row.id]

        );

      }

      res.json({
        message: "Updated"
      });

    }

  );

});



// ================= CHECKOUT =================

app.post("/checkout", (req, res) => {

  const {
    user_id,
    total,
    payment_method
  } = req.body;

  db.run(

    `INSERT INTO orders
    (user_id, total, payment_method)

    VALUES (?, ?, ?)`,

    [
      user_id,
      total,
      payment_method
    ],

    function(err) {

      if (err) {

        return res.status(500).json(err);

      }

      const orderId =
        this.lastID;

      db.all(

        `SELECT
          cart.quantity,
          products.name,
          products.price

         FROM cart

         JOIN products
         ON cart.product_id = products.id

         WHERE cart.user_id = ?`,

        [user_id],

        (err, items) => {

          items.forEach((item) => {

            db.run(

              `INSERT INTO order_items
              (order_id, product_name, price, quantity)

              VALUES (?, ?, ?, ?)`,

              [
                orderId,
                item.name,
                item.price,
                item.quantity
              ]

            );

          });

          db.run(

            `DELETE FROM cart
             WHERE user_id = ?`,

            [user_id],

            () => {

              res.json({
                message:
                  "Order placed"
              });

            }

          );

        }

      );

    }

  );

});



// ================= ORDERS =================

app.get("/orders/:userId", (req, res) => {

  db.all(

    `SELECT *
     FROM orders

     WHERE user_id = ?

     ORDER BY created_at DESC`,

    [req.params.userId],

    async (err, orders) => {

      const finalOrders = [];

      for (const order of orders) {

        const items =
          await new Promise((resolve) => {

            db.all(

              `SELECT *
               FROM order_items

               WHERE order_id = ?`,

              [order.id],

              (err, rows) => {

                resolve(rows);

              }

            );

          });

        finalOrders.push({
          ...order,
          items
        });

      }

      res.json(finalOrders);

    }

  );

});


app.get("/test-email", async (req, res) => {
  try {
    await transporter.sendMail({
      from: `"Logo Craft Studio" <${EMAIL_USER}>`,
      to: EMAIL_USER,
      subject: "Test email from LCS",
      text: "If you received this, Nodemailer works."
    });

    res.json({
      message: "Test email sent"
    });

  } catch (error) {
    console.log("TEST EMAIL ERROR:", error);

    res.status(500).json({
      error: error.message
    });
  }
});















// ================= START SERVER =================

app.listen(3000, () => {

  console.log(
    "Server running on http://localhost:3000"
  );

});