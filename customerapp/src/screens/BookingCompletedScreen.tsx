import React from 'react';
import { RootStackScreenProps } from '../navigation/types';
import { LiveTrackingScreen } from './LiveTrackingScreen';

export const BookingCompletedScreen: React.FC<RootStackScreenProps<'BookingCompleted'>> = (props) => {
  return <LiveTrackingScreen {...(props as any)} />;
};

export default BookingCompletedScreen;
