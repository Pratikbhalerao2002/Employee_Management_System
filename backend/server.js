require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || "localhost",
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "employee_management",
  waitForConnections: true,
  connectionLimit: 10
});

function validateEmployee(body) {
  const required = [
    "employee_id", "full_name", "email", "phone",
    "department", "designation", "joining_date", "salary"
  ];
  for (const key of required) {
    if (body[key] === undefined || String(body[key]).trim() === "") {
      return `${key.replaceAll("_", " ")} is required`;
    }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) return "Enter a valid email address";
  if (!/^[6-9]\d{9}$/.test(String(body.phone))) return "Enter a valid 10-digit Indian mobile number";
  if (!Number.isFinite(Number(body.salary)) || Number(body.salary) < 0) return "Salary must be zero or greater";
  if (Number.isNaN(Date.parse(body.joining_date))) return "Enter a valid joining date";
  return null;
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.get("/api/departments", async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT DISTINCT department FROM employees ORDER BY department"
    );
    res.json(rows.map(row => row.department));
  } catch (error) {
    res.status(500).json({ message: "Unable to load departments", error: error.message });
  }
});

app.get("/api/employees", async (req, res) => {
  try {
    const search = `%${(req.query.search || "").trim()}%`;
    const department = (req.query.department || "").trim();
    let sql = `SELECT * FROM employees
      WHERE (employee_id LIKE ? OR full_name LIKE ?)`;
    const params = [search, search];
    if (department) {
      sql += " AND department = ?";
      params.push(department);
    }
    sql += " ORDER BY id DESC";
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ message: "Unable to load employees", error: error.message });
  }
});

app.get("/api/employees/:id", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM employees WHERE id = ?", [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: "Employee not found" });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ message: "Unable to load employee", error: error.message });
  }
});

app.post("/api/employees", async (req, res) => {
  const problem = validateEmployee(req.body);
  if (problem) return res.status(400).json({ message: problem });
  try {
    const {
      employee_id, full_name, email, phone, department,
      designation, joining_date, salary
    } = req.body;
    const [result] = await pool.query(
      `INSERT INTO employees
       (employee_id, full_name, email, phone, department, designation, joining_date, salary)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [employee_id.trim(), full_name.trim(), email.trim(), phone.trim(),
       department.trim(), designation.trim(), joining_date, Number(salary)]
    );
    const [rows] = await pool.query("SELECT * FROM employees WHERE id = ?", [result.insertId]);
    res.status(201).json(rows[0]);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "Employee ID already exists" });
    res.status(500).json({ message: "Unable to create employee", error: error.message });
  }
});

app.put("/api/employees/:id", async (req, res) => {
  const problem = validateEmployee(req.body);
  if (problem) return res.status(400).json({ message: problem });
  try {
    const {
      employee_id, full_name, email, phone, department,
      designation, joining_date, salary
    } = req.body;
    const [result] = await pool.query(
      `UPDATE employees SET employee_id=?, full_name=?, email=?, phone=?,
       department=?, designation=?, joining_date=?, salary=? WHERE id=?`,
      [employee_id.trim(), full_name.trim(), email.trim(), phone.trim(),
       department.trim(), designation.trim(), joining_date, Number(salary), req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ message: "Employee not found" });
    const [rows] = await pool.query("SELECT * FROM employees WHERE id = ?", [req.params.id]);
    res.json(rows[0]);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ message: "Employee ID already exists" });
    res.status(500).json({ message: "Unable to update employee", error: error.message });
  }
});

app.delete("/api/employees/:id", async (req, res) => {
  try {
    const [result] = await pool.query("DELETE FROM employees WHERE id = ?", [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ message: "Employee not found" });
    res.json({ message: "Employee deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Unable to delete employee", error: error.message });
  }
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Backend running at http://localhost:${port}`));
