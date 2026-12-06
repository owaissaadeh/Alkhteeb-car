import { useState } from "react";
import Payroll from "./accounting/Payroll";
import Cheques from "./accounting/Cheques";
import Returns from "./accounting/Returns";
import Aging from "./accounting/Aging";
import Vat from "./accounting/Vat";

const TABS: [string, string, () => JSX.Element][] = [["payroll", "الرواتب والسلف", Payroll], ["cheques", "الشيكات", Cheques], ["returns", "المرتجعات وإشعار الدائن", Returns], ["aging", "أعمار الذمم", Aging], ["vat", "ضريبة المبيعات", Vat]];
export default function Accounting() {
  const [tab, setTab] = useState(localStorage.getItem("acc-tab") ?? "payroll");
  const cur = TABS.find((t) => t[0] === tab) ?? TABS[0]; const View = cur[2];
  return (<>
    <div className="tabs noprint">{TABS.map(([k, t]) => <button key={k} className={k === cur[0] ? "on" : ""} onClick={() => { setTab(k); localStorage.setItem("acc-tab", k); }}>{t}</button>)}</div>
    <View />
  </>);
}
