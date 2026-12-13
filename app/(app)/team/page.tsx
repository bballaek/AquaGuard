import type { Metadata } from "next";
import Image from "next/image";
import { Card, CardHeader, CardPanel } from "@/components/ui/card";
import { UserIcon } from "@/components/ui/icons";
import PageHeader from "@/components/ui/page-header";

export const metadata: Metadata = { title: "Team" };

const PEOPLE = [
  { name: "Puttipong Atichartsintop", role: "Developer", note: "Student ID 36927 · Class M.4/6", photo: "phutthiphong" },
  { name: "Atitouch Duangngam", role: "Developer", note: "Student ID 37157 · Class M.4/3", photo: "athithat" },
  { name: "Master Aekkarat Wongchalee", role: "Advisor", note: "Project advisor", photo: "advisor" },
];

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader description="Team Uan Klom Arom Dee, Saint Gabriel's College" icon={<UserIcon />} title="Team" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PEOPLE.map((person) => (
          <Card key={person.photo}>
            <CardHeader title={person.role} />
            <CardPanel className="flex flex-1 flex-col gap-3">
              <div className="overflow-hidden rounded-xl bg-white">
                <Image
                  alt={`Portrait of ${person.name}`}
                  className="aspect-4/5 w-full object-cover"
                  height={800}
                  src={`/team/${person.photo}.jpg`}
                  width={640}
                />
              </div>
              <div className="flex flex-col gap-0.5">
                <p className="text-body font-medium">{person.name}</p>
                <p className="text-caption text-ink-secondary">{person.note}</p>
              </div>
            </CardPanel>
          </Card>
        ))}
      </div>
    </div>
  );
}
