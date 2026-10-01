import Header from "../general/Header";
import ResumeCard from "./ResumeCard";

export default function ResumeSection() {
    return (
        <section id="resume" className="max-w-6xl mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16">
                <div>
                    <Header title="Experience" />
                    <ol>
                        <ResumeCard
                        role="Junior Backend Developer"
                        description="Factdigi Pvt. Ltd., Nepal"
                        date="Sep 2024 – present"
                        current
                        />
                    </ol>
                </div>
                <div>
                    <Header title="Education" />
                    <ol>
                        <ResumeCard
                        role="BSc in Computer Science and Information Technology"
                        description="Bhaktapur Multiple Campus, Tribhuvan University, Nepal"
                        date="2020 – 2025"/>
                        <ResumeCard
                        role="+2 in Science"
                        description="Greenfield National Higher Secondary School, Nepal"
                        date="2018 – 2020"/>
                        <ResumeCard
                        role="Secondary Education Examination"
                        description="Greenfield National Higher Secondary School, Nepal"
                        date="2018"/>
                    </ol>
                </div>
            </div>
        </section>
    )
}
