import { useEffect, useMemo, useState } from "react";

const API = "http://localhost:5000/api";
const emptyForm = {
  employee_id: "", full_name: "", email: "", phone: "",
  department: "", designation: "", joining_date: "", salary: ""
};

function App() {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [viewEmployee, setViewEmployee] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function loadEmployees() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ search, department });
      const response = await fetch(`${API}/employees?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Could not load employees");
      setEmployees(data);
    } catch (err) {
      setError(`${err.message}. Check that the backend and MySQL are running.`);
    } finally {
      setLoading(false);
    }
  }

  async function loadDepartments() {
    try {
      const response = await fetch(`${API}/departments`);
      if (response.ok) setDepartments(await response.json());
    } catch { /* departments will be available after the API starts */ }
  }

  useEffect(() => { loadEmployees(); }, [search, department]);
  useEffect(() => { loadDepartments(); }, []);

  const totalSalary = useMemo(
    () => employees.reduce((sum, item) => sum + Number(item.salary || 0), 0),
    [employees]
  );

  function openAdd() {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
    setShowForm(true);
  }

  function openEdit(employee) {
    setForm({
      ...employee,
      joining_date: String(employee.joining_date).slice(0, 10),
      salary: String(employee.salary)
    });
    setEditingId(employee.id);
    setError("");
    setShowForm(true);
  }

  function updateField(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function saveEmployee(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError("Please enter a valid email address."); return;
    }
    if (!/^[6-9]\d{9}$/.test(form.phone)) {
      setError("Please enter a valid 10-digit Indian mobile number."); return;
    }
    const url = editingId ? `${API}/employees/${editingId}` : `${API}/employees`;
    try {
      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to save employee");
      setShowForm(false);
      setMessage(editingId ? "Employee updated successfully." : "Employee added successfully.");
      await loadEmployees();
      await loadDepartments();
    } catch (err) { setError(err.message); }
  }

  async function deleteEmployee(employee) {
    if (!window.confirm(`Delete ${employee.full_name}?`)) return;
    setError(""); setMessage("");
    try {
      const response = await fetch(`${API}/employees/${employee.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Unable to delete employee");
      setMessage("Employee deleted successfully.");
      await loadEmployees();
      await loadDepartments();
    } catch (err) { setError(err.message); }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div>
          <div className="eyebrow">PEOPLE OPERATIONS</div>
          <h1>Employee Management</h1>
          <p className="subheading">Manage your team, employee records and departments.</p>
        </div>
        <button className="primary" onClick={openAdd}>＋ Add Employee</button>
      </header>

      {message && <div className="notice success">{message}</div>}
      {error && !showForm && <div className="notice error">{error}</div>}

      <section className="stats">
        <article className="stat-card"><span>Total employees shown</span><strong>{employees.length}</strong><small>Matching records</small></article>
        <article className="stat-card"><span>Departments</span><strong>{new Set(employees.map(e => e.department)).size}</strong><small>In current results</small></article>
        <article className="stat-card"><span>Total salary shown</span><strong>₹{totalSalary.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</strong><small>Current filtered results</small></article>
      </section>

      <section className="panel">
        <div className="toolbar">
          <div><h2>Employee Directory</h2><p>Search, filter and manage employee details.</p></div>
          <div className="filters">
            <input aria-label="Search employees" placeholder="Search ID or name..." value={search} onChange={e => setSearch(e.target.value)} />
            <select aria-label="Filter by department" value={department} onChange={e => setDepartment(e.target.value)}>
              <option value="">All departments</option>
              {departments.map(item => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead><tr><th>Employee</th><th>Employee ID</th><th>Department</th><th>Designation</th><th>Phone</th><th>Salary</th><th>Actions</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="7" className="empty">Loading employees...</td></tr> :
                employees.length === 0 ? <tr><td colSpan="7" className="empty">No employees found. Add your first employee.</td></tr> :
                employees.map(employee => (
                  <tr key={employee.id}>
                    <td><div className="person"><span className="avatar">{employee.full_name?.charAt(0)?.toUpperCase()}</span><div><b>{employee.full_name}</b><small>{employee.email}</small></div></div></td>
                    <td><span className="id-pill">{employee.employee_id}</span></td>
                    <td>{employee.department}</td><td>{employee.designation}</td><td>{employee.phone}</td>
                    <td>₹{Number(employee.salary).toLocaleString("en-IN")}</td>
                    <td><div className="actions">
                      <button className="text-btn" onClick={() => setViewEmployee(employee)}>View</button>
                      <button className="text-btn" onClick={() => openEdit(employee)}>Edit</button>
                      <button className="text-btn danger-text" onClick={() => deleteEmployee(employee)}>Delete</button>
                    </div></td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </section>

      {showForm && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setShowForm(false)}>
        <section className="modal">
          <div className="modal-head"><div><h2>{editingId ? "Edit employee" : "Add employee"}</h2><p>Enter the employee information below.</p></div><button className="close" onClick={() => setShowForm(false)}>×</button></div>
          {error && <div className="notice error">{error}</div>}
          <form onSubmit={saveEmployee}>
            <div className="form-grid">
              <label>Employee ID<input name="employee_id" value={form.employee_id} onChange={updateField} placeholder="EMP001" required /></label>
              <label>Full Name<input name="full_name" value={form.full_name} onChange={updateField} placeholder="Enter full name" required /></label>
              <label>Email<input type="email" name="email" value={form.email} onChange={updateField} placeholder="name@example.com" required /></label>
              <label>Phone Number<input name="phone" value={form.phone} onChange={updateField} placeholder="10-digit mobile number" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength="10" required /></label>
              <label>Department<select name="department" value={form.department} onChange={updateField} required><option value="">Select department</option>{["IT", "HR", "Finance", "Marketing", "Sales", "Operations"].map(d => <option key={d}>{d}</option>)}</select></label>
              <label>Designation<input name="designation" value={form.designation} onChange={updateField} placeholder="e.g. Software Developer" required /></label>
              <label>Joining Date<input type="date" name="joining_date" value={form.joining_date} onChange={updateField} required /></label>
              <label>Salary (₹)<input type="number" name="salary" value={form.salary} onChange={updateField} min="0" step="0.01" placeholder="25000" required /></label>
            </div>
            <div className="modal-actions"><button type="button" className="secondary" onClick={() => setShowForm(false)}>Cancel</button><button className="primary" type="submit">{editingId ? "Save Changes" : "Add Employee"}</button></div>
          </form>
        </section>
      </div>}

      {viewEmployee && <div className="overlay" onMouseDown={e => e.target === e.currentTarget && setViewEmployee(null)}>
        <section className="modal detail-modal">
          <div className="modal-head"><div><h2>Employee details</h2><p>Complete employee record.</p></div><button className="close" onClick={() => setViewEmployee(null)}>×</button></div>
          <div className="details-grid">
            {[
              ["Employee ID", viewEmployee.employee_id], ["Full Name", viewEmployee.full_name],
              ["Email", viewEmployee.email], ["Phone", viewEmployee.phone],
              ["Department", viewEmployee.department], ["Designation", viewEmployee.designation],
              ["Joining Date", String(viewEmployee.joining_date).slice(0, 10)],
              ["Salary", `₹${Number(viewEmployee.salary).toLocaleString("en-IN")}`]
            ].map(([label, value]) => <div className="detail" key={label}><small>{label}</small><b>{value}</b></div>)}
          </div>
          <div className="modal-actions"><button className="primary" onClick={() => setViewEmployee(null)}>Close</button></div>
        </section>
      </div>}
      <footer>Employee Management System <span>•</span> React · Express · MySQL</footer>
    </main>
  );
}

export default App;
