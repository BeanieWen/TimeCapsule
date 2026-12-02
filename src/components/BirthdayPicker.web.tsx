import { useAppTheme } from '@/theme/AppTheme';

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  return (
    <input
      type="date"
      aria-label="Birthday"
      value={value}
      onChange={event => onChange(event.target.value)}
      style={{ width: '100%', minHeight: 52, padding: '0 14px', borderRadius: 12, border: `1px solid ${colors.border}`, background: colors.input, color: colors.text, fontSize: 17, boxSizing: 'border-box' }}
    />
  );
}
