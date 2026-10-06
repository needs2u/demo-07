import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal } from 'react-native';
import { LucideIcon } from '../../components/LucideIcon';
import { B } from './b2bUi';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = MONTHS.map((m) => m.slice(0, 3));
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

// "15 Nov 2026" — how a chosen date is shown and sent with a quote request.
export const formatPickedDate = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')} ${SHORT_MONTHS[date.getMonth()]} ${date.getFullYear()}`;

// A month-grid date picker for "expected delivery date". Past days cannot
// be chosen.
export const B2BDatePicker: React.FC<{
  visible: boolean;
  onClose: () => void;
  onPick: (date: Date) => void;
}> = ({ visible, onClose, onPick }) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1));

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const offset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const atCurrentMonth = year === today.getFullYear() && month === today.getMonth();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity activeOpacity={1} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 }}>
        <TouchableOpacity activeOpacity={1} style={{ backgroundColor: '#fff', borderRadius: 18, padding: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <TouchableOpacity disabled={atCurrentMonth} onPress={() => setCursor(new Date(year, month - 1, 1))} hitSlop={10} style={{ opacity: atCurrentMonth ? 0.3 : 1 }}>
              <LucideIcon name="ChevronLeft" size={20} color={B.text} />
            </TouchableOpacity>
            <Text style={{ flex: 1, textAlign: 'center', color: B.text, fontWeight: '800', fontSize: 15 }}>{MONTHS[month]} {year}</Text>
            <TouchableOpacity onPress={() => setCursor(new Date(year, month + 1, 1))} hitSlop={10}>
              <LucideIcon name="ChevronRight" size={20} color={B.text} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row' }}>
            {WEEKDAYS.map((day, index) => (
              <Text key={index} style={{ width: `${100 / 7}%`, textAlign: 'center', color: B.faint, fontWeight: '700', fontSize: 12, paddingBottom: 6 }}>{day}</Text>
            ))}
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((day, index) => {
              if (day === null) return <View key={`blank-${index}`} style={{ width: `${100 / 7}%`, height: 40 }} />;
              const date = new Date(year, month, day);
              const past = date < today;
              return (
                <TouchableOpacity
                  key={day}
                  disabled={past}
                  onPress={() => { onPick(date); onClose(); }}
                  style={{ width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: past ? '#CBD5E1' : B.text, fontWeight: '600', fontSize: 14 }}>{day}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};
