import { printAsync } from 'expo-print';

/** Open the iOS print sheet (which also offers Save to PDF). */
export const printHtml = (html: string) => printAsync({ html });
