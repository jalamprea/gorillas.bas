import { defineMessages, useMessages } from '../i18n';

const messages = defineMessages({
  en: { status: 'Under construction' },
  es: { status: 'En construcción' },
});

export function App() {
  const t = useMessages(messages);
  return (
    <main>
      <h1>gorillas.bas</h1>
      <p>{t.status}</p>
    </main>
  );
}
