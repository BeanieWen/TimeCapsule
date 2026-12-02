import { useAppTheme } from '@/theme/AppTheme';

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  const today = new Date();
  const parsed = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const selectedYear = parsed ? Number(parsed[1]) : 0;
  const selectedMonth = parsed ? Number(parsed[2]) : 0;
  const selectedDay = parsed ? Number(parsed[3]) : 0;
  const years = Array.from({ length: 126 }, (_, index) => today.getFullYear() - index);
  const months = Array.from({ length: 12 }, (_, index) => index + 1);
  const daysInMonth = selectedYear && selectedMonth ? new Date(selectedYear, selectedMonth, 0).getDate() : 31;
  const days = Array.from({ length: daysInMonth }, (_, index) => index + 1);
  function update(part: 'year' | 'month' | 'day', raw: string) {
    const year = part === 'year' ? Number(raw) : selectedYear;
    const month = part === 'month' ? Number(raw) : selectedMonth;
    let day = part === 'day' ? Number(raw) : selectedDay;
    if (!year || !month || !day) return;
    day = Math.min(day, new Date(year, month, 0).getDate());
    const next = new Date(year, month - 1, day);
    if (next > today) return;
    onChange(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  return (
    <div style={{ display: 'flex', gap: 8, width: '100%' }}>
      {([['Month', months, selectedMonth], ['Day', days, selectedDay], ['Year', years, selectedYear]] as const).map(([label, options, selected]) => (
        <label key={label} style={{ flex: 1, color: colors.mutedText, fontSize: 11 }}>
          {label}
          <select aria-label={label} value={selected || ''} onChange={event => update(label.toLowerCase() as 'month' | 'day' | 'year', event.target.value)} style={{ display: 'block', width: '100%', minHeight: 52, marginTop: 4, padding: '0 8px', borderRadius: 12, border: `1px solid ${colors.border}`, background: colors.input, color: colors.text, fontSize: 16, boxSizing: 'border-box' }}>
            <option value="">{label}</option>
            {options.map(option => <option key={option} value={option}>{label === 'Month' ? new Date(2020, option - 1, 1).toLocaleString('en-US', { month: 'short' }) : option}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}
