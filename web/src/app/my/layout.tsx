// Burmese subtree. Wraps content in lang="my" so Myanmar typography rules
// (line height, no negative tracking) and the Myanmar font apply.
export default function MyLayout({ children }: LayoutProps<"/my">) {
  return (
    <div lang="my" className="flex min-h-full flex-1 flex-col">
      {children}
    </div>
  );
}
