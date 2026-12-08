import DetailList from "@/components/common/DetailList";
import { useLocations } from "@/hooks/useLocations";
import { CONTACT_TIMES } from "@/utils/constants";
import { formatDate, parseJsonArray, titleCase } from "@/utils/formatters";

export default function ClientDetails({ client }) {
  const { stateName } = useLocations();
  const pocs = parseJsonArray(client.pocDetails);
  const services = parseJsonArray(client.serviceDetails);

  return (
    <DetailList
      items={[
        ["Client Name", client.clientName],
        ["Client Type", titleCase(client.clientType)],
        ["Primary Phone", client.phoneNumber],
        ["Secondary Phone", client.secondaryPhone],
        ["Email", client.email],
        ["Registration Date", formatDate(client.registrationDate)],
        ["Category", titleCase(client.clientCategory)],
        ["Source", titleCase(client.clientSource)],
        ["Preferred Contact", titleCase(client.preferredContact)],
        ["Preferred Time", CONTACT_TIMES.find((t) => t.value === client.preferredTime)?.label ?? "Any Time"],
        ["GST Number", client.gstNumber],
        ["PAN Number", client.panNumber],
        ["Address", [client.address1, client.address2].filter(Boolean).join(", ")],
        ["State & City", `${stateName(client.state)}, ${client.city || "N/A"}`],
        ["Postal Code", client.postalCode],
        ["Internal Notes", client.internalNotes],
        ["Point of Contact", pocs.length ? pocs.map((p, i) => <div key={i}>{p.name} {p.designation && `(${p.designation})`} {p.contact}</div>) : "N/A"],
        ["Previous Services", services.length ? services.map((s, i) => <div key={i}>{s.service} — {formatDate(s.serviceDate)}</div>) : "N/A"],
      ]}
    />
  );
}
