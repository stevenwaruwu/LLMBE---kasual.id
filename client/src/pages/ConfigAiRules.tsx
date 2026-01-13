import { useEffect, useState } from "react";
import { getAiRules, createAiRule, sendChat } from "../service/api";
import IntentSelect from "../components/IntentSelect";

export default function ConfigAiRules() {
  const [rules, setRules] = useState<any[]>([]);
  const [form, setForm] = useState({
    intent: "",
    pattern: "",
    response_template: ""
  });

  const [testMessage, setTestMessage] = useState("");
  const [testReply, setTestReply] = useState("");

  async function loadRules() {
    const data = await getAiRules();
    setRules(data);
  }

  useEffect(() => {
    loadRules();
  }, []);

  async function saveRule() {
    if (!form.intent || !form.pattern || !form.response_template) return;

    await createAiRule(form);
    setForm({ intent: "", pattern: "", response_template: "" });
    loadRules();
  }

  async function runTest() {
    const res = await sendChat(testMessage, { stock_yard: 120 });
    setTestReply(res.reply);
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">AI Rules Config (MVP)</h1>

      {/* Create Rule */}
      <div className="space-y-3 mb-8">
        <IntentSelect
          value={form.intent}
          onChange={v => setForm({ ...form, intent: v })}
        />

        <input
          className="border p-2 w-full"
          placeholder="Keyword trigger (contoh: berapa stok)"
          value={form.pattern}
          onChange={e =>
            setForm({ ...form, pattern: e.target.value })
          }
        />

        <textarea
          className="border p-2 w-full"
          placeholder="Response template"
          rows={3}
          value={form.response_template}
          onChange={e =>
            setForm({ ...form, response_template: e.target.value })
          }
        />

        <button
          onClick={saveRule}
          className="bg-blue-600 text-white px-4 py-2"
        >
          Simpan Rule
        </button>
      </div>

      {/* Test Chat */}
      <div className="border p-4 mb-8">
        <h2 className="font-semibold mb-2">Test Chat</h2>

        <input
          className="border p-2 w-full mb-2"
          placeholder="Ketik pesan user..."
          value={testMessage}
          onChange={e => setTestMessage(e.target.value)}
        />

        <button
          onClick={runTest}
          className="bg-green-600 text-white px-4 py-2"
        >
          Test
        </button>

        {testReply && (
          <div className="mt-3 p-3 bg-gray-100">
            Reply: {testReply}
          </div>
        )}
      </div>

      {/* Rules Table */}
      <table className="w-full border">
        <thead>
          <tr className="bg-gray-100">
            <th className="border p-2">ID</th>
            <th className="border p-2">Intent</th>
            <th className="border p-2">Pattern</th>
            <th className="border p-2">Response</th>
            <th className="border p-2">System</th>
          </tr>
        </thead>
        <tbody>
          {rules.map(r => (
            <tr key={r.id}>
              <td className="border p-2">{r.id}</td>
              <td className="border p-2">{r.intent}</td>
              <td className="border p-2">{r.pattern}</td>
              <td className="border p-2">{r.response_template}</td>
              <td className="border p-2">
                {r.is_system ? "Yes" : "No"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
