import { Select, Textarea } from "@/components/common/Input";
import Input from "@/components/common/Input";
import { INTERACTION_TYPES, OUTCOMES } from "@/utils/constants";

export default function InteractionFields({ bind }) {
  return (
    <>
      <Select label="Interaction Type" required options={INTERACTION_TYPES} className="md:col-span-4" {...bind("interaction_type")} />
      <Input label="Interaction Date" type="datetime-local" required className="md:col-span-4" {...bind("interaction_date")} />
      <Select label="Outcome" required placeholder="Select Outcome" options={OUTCOMES} className="md:col-span-4" {...bind("outcome")} />
      <Textarea label="Notes" className="md:col-span-12" {...bind("notes")} />
    </>
  );
}
