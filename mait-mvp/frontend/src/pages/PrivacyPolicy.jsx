import React from 'react';
import { Shield, Cpu, Eye, ArrowLeft } from 'lucide-react';

const CONTACT_EMAIL = 'mentor@mentalmaths.au';
const LAST_UPDATED = '9 December 2026';

function Section({ number, title, children }) {
    return (
        <div>
            <h3 className="text-lg font-bold mb-2">{number}. {title}</h3>
            <div className="text-muted-foreground space-y-3 leading-relaxed">{children}</div>
        </div>
    );
}

function List({ items }) {
    return (
        <ul className="list-disc pl-6 space-y-1">
            {items.map((item) => <li key={item}>{item}</li>)}
        </ul>
    );
}

export default function PrivacyPolicy({ navigate }) {
    return (
        <div className="min-h-screen bg-cosmic noise-overlay text-foreground flex flex-col p-6 max-w-4xl mx-auto">
            <header className="flex items-center gap-4 mb-12 animate-reveal animate-reveal-1">
                <button
                    onClick={() => navigate('landing')}
                    className="p-2 rounded-lg bg-surface-1 border border-surface-3 hover:border-primary/50 transition-all group"
                    aria-label="Back to home"
                >
                    <ArrowLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                </button>
                <h1 className="text-3xl font-display font-bold">Privacy Policy</h1>
            </header>

            <main className="space-y-12 pb-20">
                <section className="animate-reveal animate-reveal-2 bg-surface-1 border border-surface-3 rounded-2xl p-8">
                    <div className="flex items-center gap-3 mb-4 text-primary">
                        <Shield size={24} />
                        <h2 className="text-xl font-bold">In short</h2>
                    </div>
                    <p className="text-muted-foreground leading-relaxed">
                        MAIT (My AI Tutor) is run by Darayat Ilham Chowdhury (Mental Maths Mentor). We don't sell your data and we don't use it for advertising. This page explains, in plain language, what we collect, what our AI does with it, which outside services receive it, and how to get it changed or deleted. Many MAIT users are school students, so we have tried to write it so a student can follow it.
                    </p>
                </section>

                <div className="grid md:grid-cols-2 gap-6">
                    <div className="animate-reveal animate-reveal-3 bg-surface-1 border border-surface-3 rounded-2xl p-8">
                        <div className="flex items-center gap-3 mb-4 text-accent">
                            <Eye size={20} />
                            <h3 className="text-lg font-bold">Please don't share personal details</h3>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            MAIT does not currently remove personal details automatically from what you type or upload. Anything you send to the cloud tutor goes to Google Gemini as written. Please leave out names, phone numbers, addresses, emails and photos of people.
                        </p>
                    </div>

                    <div className="animate-reveal animate-reveal-4 bg-surface-1 border border-surface-3 rounded-2xl p-8">
                        <div className="flex items-center gap-3 mb-4 text-secondary">
                            <Cpu size={20} />
                            <h3 className="text-lg font-bold">Free Demo stays in your browser</h3>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                            In the Free Demo, the tutor runs on your own device. Your demo chat is not sent to our servers or to Google Gemini. To run it, your browser downloads the AI model from a third-party host, and the page loads fonts, code libraries and the Google Sign-In button from public services (Google Fonts, jsDelivr, Google), which can see your IP address.
                        </p>
                    </div>
                </div>

                <section className="animate-reveal animate-reveal-5 space-y-8">
                    <Section number={1} title="What we collect">
                        <p>When you use MAIT, your browser is given a random MAIT ID. Linked to that ID, we store:</p>
                        <List items={[
                            'your chat messages with the cloud tutor and its replies, with the time of each message;',
                            'a learning profile: your fatigue level, an estimate of your thinking level (see section 3), and a mastery score;',
                            'worksheets and documents you create in Worksheet Studio, including text our AI reads from images you upload (the images themselves are not kept).',
                        ]} />
                        <p>
                            If you sign in with Google, we also store your Google account ID (your MAIT ID is built from it), name, email address and profile picture, and when you signed up and last signed in. Access-code users are not asked for a name or email.
                        </p>
                        <p>
                            If you use the feedback box, your message and your MAIT ID are emailed to us and kept in our email inbox. We can't reply unless you include a way to contact you. If you joined our waitlist, we keep your email address.
                        </p>
                        <p>
                            MAIT does not track your keystrokes or typing patterns. (An earlier version measured typing speed and pauses; that feature has been removed, and any typing profile left in your browser is cleared the next time you open the chat.)
                        </p>
                        <p>
                            Your browser also keeps some data on your device (local storage): your sign-in details, an autosaved copy of your chat and your preferences. Clearing your browser's site data removes it.
                        </p>
                    </Section>

                    <Section number={2} title="How we use it">
                        <List items={[
                            'to run the tutor and remember your conversation so answers make sense;',
                            'to adjust how the tutor teaches you and to manage study breaks (see section 3);',
                            'to save your worksheets and documents;',
                            'to fix bugs and keep the service working;',
                            'to reply to feedback you send us.',
                        ]} />
                        <p>
                            We do not sell your data, use it for advertising, or use it to train AI models.
                        </p>
                    </Section>

                    <Section number={3} title="Decisions made by computer programs">
                        <p>
                            Australian privacy law requires us to tell you when a computer program uses your personal information to make, or help make, a decision that could significantly affect you. Because MAIT is used by students, we treat decisions about your access to tutoring as significant.
                        </p>
                        <p><strong className="text-foreground">Study-break pause (made automatically, without a person checking it).</strong></p>
                        <List items={[
                            'Information used: how many messages you have sent to the cloud tutor in the last 15 minutes, and when you sent them.',
                            'What it decides: if you send a lot of messages in a short time, MAIT marks you as "tired" and gives shorter answers using less syllabus material. If you keep going, it pauses the cloud tutor and the chat box for a break. After a short break, reload the page to continue. If the pause does not lift, use "Clear conversation history" or email us and a person will reset it.',
                            'The pause is a wellbeing feature, not a penalty. It is not shared with your school. Our AI provider receives your fatigue level only as an instruction about how long to make answers (see section 4).',
                        ]} />
                        <p><strong className="text-foreground">Teaching level (the computer program helps the AI decide how to teach you).</strong></p>
                        <List items={[
                            'Information used: the wording of your questions to the cloud tutor.',
                            'What it decides: a program estimates your thinking level (based on Bloom\'s taxonomy) and a mastery score, and tells the AI tutor how to pitch its explanations. The level is stored with your messages.',
                            'It changes how the tutor explains things. It is not a mark or grade and is not shared with your school. Our AI provider receives it only as an instruction about how to pitch answers (see section 4).',
                        ]} />
                        <p>
                            If you think a pause or a teaching level is wrong, or you want to know more about how it works, email us at <a className="underline" href={`mailto:${CONTACT_EMAIL}?subject=MAIT%20privacy%20-%20automated%20decision`}>{CONTACT_EMAIL}</a> and a person will look at it.
                        </p>
                    </Section>

                    <Section number={4} title="Who else receives your data">
                        <List items={[
                            'Google Gemini (AI provider): your cloud tutor questions, up to the last 20 messages of your conversation (yours and the tutor\'s), your fatigue level and teaching level, images you upload for scanning, and worksheet and teacher requests. If you are signed in and choose the on-device tutor, questions asking it to explain, prove, derive, "why", "how does" or "step by step" are also sent to the cloud tutor for a fuller answer.',
                            'Google Sign-In: to log you in.',
                            'Our hosting and database providers: to run MAIT and store the data listed in section 1.',
                            'Sentry (error and performance monitoring): technical details about requests, including your MAIT ID, and about errors, which can include parts of the request.',
                            'Resend (email service) and our email inbox provider (Google): to deliver and keep feedback you send us.',
                        ]} />
                        <p>
                            Some of these providers process data outside Australia, including in the United States.
                        </p>
                    </Section>

                    <Section number={5} title="How long we keep it">
                        <p>
                            We keep your data until you delete it or ask us to delete it. You can clear your chat history and your learning profile in the app. To delete your whole account (including your name and email), email us and we will delete it. Copies held by our service providers (for example error logs and emails) are kept for those providers' own retention periods. Typing profiles saved on our server by an earlier version are no longer used and are removed when your record is next updated; email us to have yours deleted straight away.
                        </p>
                    </Section>

                    <Section number={6} title="Access, correction and complaints">
                        <p>
                            You can ask to see or correct the personal information we hold about you, or make a privacy complaint, by emailing <a className="underline" href={`mailto:${CONTACT_EMAIL}?subject=MAIT%20privacy`}>{CONTACT_EMAIL}</a>. We aim to reply within 30 days. If you are not happy with our response, you can complain to the Office of the Australian Information Commissioner at <a className="underline" href="https://www.oaic.gov.au" target="_blank" rel="noopener noreferrer">oaic.gov.au</a>.
                        </p>
                        <p>
                            If you are under 15, please ask a parent or carer to read this page with you before you sign in.
                        </p>
                    </Section>
                </section>

                <footer className="mt-20 pt-10 border-t border-surface-3 text-center">
                    <p className="text-xs text-muted-foreground italic">
                        Last updated: {LAST_UPDATED}. Built with care by Darayat Ilham Chowdhury, Mental Maths Mentor.
                    </p>
                </footer>
            </main>
        </div>
    );
}
