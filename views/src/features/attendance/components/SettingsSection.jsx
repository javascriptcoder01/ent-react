// SettingsSection.jsx — har settings tab ka card; onSave diya ho to footer mein Save / Reset
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import ErrorMessage from "@/components/feedback/ErrorMessage";

export default function SettingsSection({ title, description, actions, children, onSave, onReset, dirty, saving, error }) {
  const submit = (event) => {
    event.preventDefault();
    onSave();
  };

  const body = (
    <>
      {description && <p className="mb-4">{description}</p>}
      {children}
      <ErrorMessage message={error} className="mt-4" />
      {onSave && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="submit" loading={saving} disabled={!dirty}>Save</Button>
          <Button variant="outline" disabled={!dirty || saving} onClick={onReset}>Reset</Button>
          {dirty && <span className="text-xs text-warning">Unsaved changes — Save dabana na bhoolein</span>}
        </div>
      )}
    </>
  );

  return (
    <Card title={title} actions={actions}>
      {onSave ? <form onSubmit={submit} noValidate>{body}</form> : body}
    </Card>
  );
}
