import Input, { Select } from "@/components/common/Input";
import StateCitySelect from "@/components/common/StateCitySelect";
import { CLIENT_PRIORITIES, CLIENT_STATUSES, CLIENT_TYPES } from "@/utils/constants";

// Same filter keys as ClientFilters, in the campaign page layout. `children` sits at the end of the row.
export default function CampaignFilters({ filters, onChange, children }) {
  const field = (name) => ({ value: filters[name], onChange: (e) => onChange({ [name]: e.target.value }) });
  return (
    <div className="grid grid-cols-2 items-center gap-2 border-y border-border px-5 py-4 md:grid-cols-4 xl:flex xl:flex-wrap">
      <Input type="search" placeholder="Search by Client Name" className="xl:w-48" {...field("client_name")} />
      <Input type="search" placeholder="Mobile" className="xl:w-36" {...field("mobile")} />
      <Input type="search" placeholder="Email" className="xl:w-44" {...field("email")} />
      <StateCitySelect labels={null} className="xl:w-44" state={filters.state} city={filters.city} onChange={onChange} />
      <Select placeholder="Select Status" options={CLIENT_STATUSES} className="xl:w-36" {...field("client_status")} />
      <Select placeholder="Select Priority" options={CLIENT_PRIORITIES} className="xl:w-36" {...field("priority")} />
      <Select placeholder="Client Type" options={CLIENT_TYPES} className="xl:w-36" {...field("client_type")} />
      <div className="xl:ml-auto">{children}</div>
    </div>
  );
}
