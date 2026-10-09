import { Dispatch, SetStateAction, useCallback } from 'react';
import { Alert } from 'react-native';
import { b2bApi, B2BBusiness, b2bErrorMessage } from './b2bApi';

// The heart on a business card. The list updates at once and is put back if
// the server refuses, so the heart never shows a state that was not saved.
// Resolves to whether the change was saved.
export const useSaveToggle = (setBusinesses: Dispatch<SetStateAction<B2BBusiness[]>>) =>
  useCallback(
    async (business: B2BBusiness): Promise<boolean> => {
      const next = !business.isSaved;
      const apply = (saved: boolean) =>
        setBusinesses((rows) => rows.map((row) => (row.id === business.id ? { ...row, isSaved: saved } : row)));
      apply(next);
      try {
        await b2bApi.toggleSave(business.id, next);
        return true;
      } catch (error) {
        apply(!next);
        Alert.alert('Could not update', b2bErrorMessage(error));
        return false;
      }
    },
    [setBusinesses]
  );
