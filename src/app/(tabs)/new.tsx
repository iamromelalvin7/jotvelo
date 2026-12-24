import { Redirect } from 'expo-router';

/** Never shown: the Create tab is disabled and opens the /create sheet instead. */
export default function NewPlaceholder() {
  return <Redirect href="/create" />;
}
