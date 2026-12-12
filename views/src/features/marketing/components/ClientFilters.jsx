import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import StateCitySelect from "@/components/common/StateCitySelect";
import { CLIENT_PRIORITIES, CLIENT_STATUSES, CLIENT_TYPES } from "@/utils/constants";

export const EMPTY_CLIENT_FILTERS = { state: "", city: "", client_name: "", client_status: "", priority: "", client_type: "", mobile: "", email: "" };

// children (optional) sits right after "Search by Email", e.g. a Grid / List switch
export default function ClientFilters({ filters, onChange, children }) {
  const field = (name) => ({ value: filters[name], onChange: (e) => onChange({ [name]: e.target.value }) });
  return (
    <FilterBar>
      <StateCitySelect labels={null} className="" state={filters.state} city={filters.city} onChange={onChange} />
      <Input type="search" placeholder="Search by Client Name" {...field("client_name")} />
      <Select placeholder="All Statuses" options={CLIENT_STATUSES} {...field("client_status")} />
      <Select placeholder="All Priorities" options={CLIENT_PRIORITIES} {...field("priority")} />
      <Select placeholder="All Types" options={CLIENT_TYPES} {...field("client_type")} />
      <Input type="search" placeholder="Search by Mobile" {...field("mobile")} />
      <Input type="search" placeholder="Search by Email" {...field("email")} />
      {children}
    </FilterBar>
  );
}
