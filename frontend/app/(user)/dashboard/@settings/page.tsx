import ThemeToggle from '@/components/app/ThemeToggle';

export default function Settings() {
  return (
    <section aria-labelledby="appearance-heading" className="surface-card max-w-lg space-y-3 p-4 sm:p-6">
      <div>
        <h2 id="appearance-heading" className="text-base font-semibold">Display</h2>
        <p className="text-sm text-muted-foreground">
          Choose light or dark, or follow your device. Saved on this browser.
        </p>
      </div>
      <ThemeToggle className="border-input bg-card text-foreground focus-visible:ring-ring" />
    </section>
  );
}
