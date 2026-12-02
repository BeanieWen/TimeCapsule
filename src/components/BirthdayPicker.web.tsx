import { useAppTheme } from '@/theme/AppTheme';

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <input
      type="date"
      aria-label="Birthday"
      value={value}
      max={today}
      onChange={event => onChange(event.target.value > today ? today : event.target.value)}
      style={{ display: 'block', width: '100%', maxWidth: '100%', minHeight: 52, padding: '0 14px', borderRadius: 12, border: `1px solid ${colors.border}`, background: colors.input, color: colors.text, fontSize: 17, boxSizing: 'border-box' }}
    />
  );
}
