import { useEffect, useState } from "react";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import { useAppDispatch } from "@/hooks/useAppDispatch";
import { useAppSelector } from "@/hooks/useAppSelector";
import { createOfficeLocation, deleteOfficeLocation, fetchOfficeLocations, updateOfficeLocation } from "../../attendanceActions";
import { selectResource } from "../../attendanceSelectors";
import { useSaveOp } from "../../hooks/useSaveOp";
import ConfirmModal from "../ConfirmModal";
import OfficeForm from "./OfficeForm";
import ResourceTable from "@/features/attendance/components/ResourceTable";

const NEW_OFFICE = { name: "", latitude: "", longitude: "", radiusMeters: 100, isActive: true };

const toForm = ({ id, name, latitude, longitude, radiusMeters, isActive }) => ({
  id,
  name,
  latitude: Number(latitude),
  longitude: Number(longitude),
  radiusMeters,
  isActive: Boolean(isActive),
});

export default function OfficeLocationTab() {
  const dispatch = useAppDispatch();
  const { data, loading } = useAppSelector(selectResource("officeLocations"));
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const [create, creating] = useSaveOp(createOfficeLocation);
  const [update, updating] = useSaveOp(updateOfficeLocation);
  const [remove, deleting] = useSaveOp(deleteOfficeLocation);

  useEffect(() => {
    dispatch(fetchOfficeLocations());
  }, [dispatch]);

  const save = ({ id, ...body }) => {
    const close = () => setEditing(null);
    if (id) update({ id, ...body }, close);
    else create(body, close);
  };

  const columns = [
    { key: "name", header: "Name" },
    { key: "radiusMeters", header: "Radius", render: (o) => `${o.radiusMeters} m` },
    { key: "isActive", header: "Status", render: (o) => <Badge tone={o.isActive ? "success" : "neutral"}>{o.isActive ? "Active" : "Inactive"}</Badge> },
    {
      key: "actions",
      header: "Actions",
      render: (o) => (
        <div className="flex gap-1">
          <Button variant="icon" icon="bx-edit" aria-label={`Edit ${o.name}`} onClick={() => setEditing(toForm(o))} />
          <Button variant="icon" icon="bx-trash" aria-label={`Delete ${o.name}`} onClick={() => setRemoving(o)} />
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card title="Office Location" bodyClassName="" actions={<Button icon="bx-plus" onClick={() => setEditing(NEW_OFFICE)}>Add Office</Button>}>
        <ResourceTable resourceKey="officeLocations" columns={columns} rows={data ?? []} loading={loading && !data} emptyText="Office add karein, tabhi punch-in chalega" />
      </Card>

      {/* key: doosra office kholne par form naye data se shuru ho */}
      {editing && <OfficeForm key={editing.id ?? "new"} office={editing} saving={creating || updating} onSave={save} onClose={() => setEditing(null)} />}

      <ConfirmModal
        open={Boolean(removing)}
        title="Delete Office Location"
        message={`"${removing?.name}" delete karein? Agar is par attendance lagi hai to delete ki jagah inactive ho jayegi.`}
        loading={deleting}
        onConfirm={() =>
          remove({ id: removing.id }, () => {
            if (editing?.id === removing.id) setEditing(null);
            setRemoving(null);
          })
        }
        onClose={() => setRemoving(null)}
      />
    </div>
  );
}
