// "About Us" section at the bottom of the landing page.
//
// Photos live in src/assets/team/. To change one, swap the file or the import below.
// A member without a `photo` shows their initials instead.

import morauda from "../assets/team/photo-1.jpg";
import manuel from "../assets/team/photo-2.jpg";
import canelas from "../assets/team/photo-3.jpg";
import bernabe from "../assets/team/photo-4.jpg";
import ariola from "../assets/team/photo-5.jpg";

type Member = {
  name: string;
  role: string;
  photo?: string;
};

const team: Member[] = [
  { name: "Wiljean Mae G. Ariola", role: "Project Manager & Researcher", photo: ariola },
  { name: "Melfred U. Bernabe", role: "Frontend & Researcher", photo: bernabe },
  { name: "Leon Angelo Kharl A. Cañelas", role: "Documentation & Researcher", photo: canelas },
  { name: "Catherine Manuel", role: "Backend & Researcher", photo: manuel },
  { name: "Gabriel Ivan T. Morauda", role: "Backend & Researcher", photo: morauda },
];

// "Melfred U. Bernabe" -> "MB" (first and last name)
function getInitials(name: string) {
  const words = name.split(" ");
  return words[0][0] + words[words.length - 1][0];
}

export default function AboutUs() {
  return (
    <section className="section">
      <div className="container">
        <div className="section-heading team-heading">
          <h2>About Us</h2>
        </div>

        <div className="team">
          {team.map((member) => (
            <article key={member.name}>
              {member.photo ? (
                <img className="team-photo" src={member.photo} alt={member.name} />
              ) : (
                <div className="team-photo team-initials">{getInitials(member.name)}</div>
              )}
              <h3>{member.name}</h3>
              <p>{member.role}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
