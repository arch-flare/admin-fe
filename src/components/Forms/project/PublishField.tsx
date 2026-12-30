interface Props {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const PublishField = ({ checked, onChange }: Props) => (
  <div className="mb-4.5 rounded border border-stroke p-4 dark:border-strokedark">
    <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-black dark:text-white">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4"
      />
      Show on public website
    </label>
    <p className="mt-2 text-sm">
      Leave this off to keep a client&rsquo;s project private.
    </p>
  </div>
);

export default PublishField;
