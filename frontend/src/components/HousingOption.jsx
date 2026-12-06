import { Button } from './Button.jsx';

export function HousingOption({ icon: Icon, title, description, onClick }) {
  return (
    <Button
      className="group flex min-h-40 w-full cursor-pointer flex-col items-start gap-[.65rem] rounded-[1.25rem] border border-[#aacbb9] bg-white p-[clamp(1rem,2.5vw,2rem)] text-left transition-colors duration-150 hover:border-[#164737] hover:bg-[#f9fdfa] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#397158] active:translate-y-px"
      onClick={onClick}
    >
      <span className="grid size-12 place-items-center rounded-xl bg-[#b8ebd3] text-[#164737] group-even:bg-[#e0eee5]"><Icon className="size-6 stroke-[1.8]" aria-hidden="true" /></span>
      <span className="text-[1.3rem] leading-[1.12] font-bold tracking-[-.025em]">{title}</span>
      <span className="max-w-[40ch] text-[1rem] leading-[1.4] text-[#46574f]">{description}</span>
    </Button>
  );
}
