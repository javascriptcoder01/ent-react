import Input, { Select, Textarea } from "@/components/common/Input";
import StateCitySelect from "@/components/common/StateCitySelect";
import { EVENT_TYPES, LEAD_PRIORITIES, LEAD_SOURCES, LEAD_STATUSES } from "@/utils/constants";

// names maps the state / city / priority fields, which differ between the two backend endpoints
export default function LeadFields({ names, values, setValues, bind, errors = {} }) {
  return (
    <>
      <Select label="Event Type" required options={EVENT_TYPES} className="md:col-span-3" {...bind("event_type")} />
      <StateCitySelect
        required
        labels={["Event State", "Event City"]}
        state={values[names.state]}
        city={values[names.city]}
        errors={[errors[names.state]]}
        onChange={({ state, city }) => setValues((v) => ({ ...v, [names.state]: state, [names.city]: city }))}
      />
      <Input label="Venue" required className="md:col-span-3" {...bind("venue")} />
      <Input label="Event Date" required type="date" className="md:col-span-3" {...bind("event_date")} />
      <Input label="People Count" type="number" min="0" className="md:col-span-3" {...bind("people_count")} />
      <Select label="Lead Source" required options={LEAD_SOURCES} className="md:col-span-3" {...bind("lead_source")} />
      <Select label="Lead Status" required options={LEAD_STATUSES} className="md:col-span-3" {...bind("lead_status")} />
      <Select label="Lead Priority" required options={LEAD_PRIORITIES} className="md:col-span-3" {...bind(names.priority)} />
      <Input label="Next Follow-up" required type="datetime-local" className="md:col-span-3" {...bind("next_followup")} />
      <Textarea label="Requirement" className="md:col-span-6" {...bind("requirement")} />
      <Textarea label="Additional Details" className="md:col-span-12" {...bind("additional_details")} />
    </>
  );
}
