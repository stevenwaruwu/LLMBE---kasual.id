type Props = {
  value: string;
  onChange: (v: string) => void;
};

const intents = [
  { value: "greeting", label: "Greeting" },
  { value: "ask_stock", label: "Ask Stock" },
  { value: "ask_price", label: "Ask Price" },
  { value: "ask_color", label: "Ask Color" }
];

export default function IntentSelect({ value, onChange }: Props) {
  return (
    <select
      className="border p-2 w-full"
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="">Pilih intent...</option>
      {intents.map(i => (
        <option key={i.value} value={i.value}>
          {i.label}
        </option>
      ))}
    </select>
  );
}
