import { useState } from "react";
import { api } from "../api";
export default function Login() {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault();
    try { const r = await api("/auth/login", { body: { email, password } }); localStorage.setItem("token", r.token); localStorage.setItem("user", JSON.stringify(r.user)); location.href = r.user.role === "OWNER" || r.user.role === "ACCOUNTANT" ? "/" : "/agenda"; }
    catch (x: any) { setErr(x.message); }
  }
  return (
    <form className="card login" onSubmit={go}>
      <h1 className="t" style={{ textAlign: "center" }}>الخطيب <span style={{ color: "var(--green)" }}>كار</span></h1>
      <label>البريد</label><input value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" />
      <label style={{ marginTop: 10 }}>كلمة المرور</label><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} dir="ltr" />
      {err && <div className="err">{err}</div>}
      <button style={{ marginTop: 12, width: "100%" }}>دخول</button>
    </form>
  );
}
