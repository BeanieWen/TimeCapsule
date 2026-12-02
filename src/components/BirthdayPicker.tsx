import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '@/theme/AppTheme';

const months = ['Month','January','February','March','April','May','June','July','August','September','October','November','December'];
const currentYear = new Date().getFullYear();
const years = ['Year', ...Array.from({length: 126}, (_, i) => String(currentYear - i))];

function parse(value: string) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value); return m ? { year:m[1], month:String(Number(m[2])), day:String(Number(m[3])) } : {year:'Year',month:'Month',day:'Day'}; }
function maxDay(year: string, month: string) { return year !== 'Year' && month !== 'Month' ? new Date(Number(year), Number(month), 0).getDate() : 31; }

export default function BirthdayPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { colors } = useAppTheme();
  const [draft, setDraft] = useState(parse(value));
  useEffect(() => setDraft(parse(value)), [value]);
  const dayOptions = useMemo(() => ['Day', ...Array.from({length:maxDay(draft.year,draft.month)}, (_, i) => String(i+1))], [draft.year,draft.month]);
  const update = (part: 'year'|'month'|'day', next: string) => {
    const candidate = {...draft, [part]: next};
    const max = maxDay(candidate.year, candidate.month);
    if (candidate.day !== 'Day' && Number(candidate.day) > max) candidate.day = String(max);
    if (candidate.year !== 'Year' && candidate.month !== 'Month' && candidate.day !== 'Day') {
      const date = new Date(Number(candidate.year), Number(candidate.month)-1, Number(candidate.day));
      if (date > new Date()) return;
      onChange(`${candidate.year}-${candidate.month.padStart(2,'0')}-${candidate.day.padStart(2,'0')}`);
    }
    setDraft(candidate);
  };
  return <View style={styles.row}>{([['month', months], ['day', dayOptions], ['year', years]] as const).map(([part, options]) => <Pressable key={part} onPress={() => { const i = Math.max(0, options.indexOf(draft[part])); update(part, options[(i + 1) % options.length]); }} style={[styles.wrap,{backgroundColor:colors.input,borderColor:colors.border}]}><Text style={[styles.label,{color:colors.mutedText}]}>{part[0].toUpperCase()+part.slice(1)}</Text><Text style={[styles.value,{color:colors.text}]}>{draft[part]}</Text></Pressable>)}</View>;
}
const styles = StyleSheet.create({row:{flexDirection:'row',gap:8,width:'100%'},wrap:{flex:1,minHeight:58,borderWidth:1,borderRadius:12,paddingHorizontal:10,paddingVertical:6},label:{fontSize:11,marginBottom:2},value:{fontSize:16}});
