import { Component, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './services.component.html',
  styleUrls: ['./services.component.css']
})
export class ServicesComponent implements AfterViewInit {
  services = [
    { icon: '🚀', title: 'Backend Development', desc: 'Developing robust server-side logic using Grails, Groovy, and Java Spring Boot for scalable enterprise applications.' },
    { icon: '📱', title: 'Frontend Development', desc: 'Building user-friendly and responsive interfaces with React.js, focusing on performance and web accessibility.' },
    { icon: '📡', title: 'RESTful API Engineering', desc: 'Designing and implementing efficient APIs to facilitate seamless communication between front-end and back-end systems.' },
    { icon: '🗄️', title: 'Database Management', desc: 'Managing SQL databases (MySQL) and optimizing data handling for secure and fast storage and retrieval.' },
    { icon: '🛠️', title: 'Integration Services', desc: 'Working with Xshell for server management and RabbitMQ for distributed message queuing.' },
    { icon: '🔍', title: 'Testing & Validation', desc: 'Utilizing Postman and Swagger for rigorous API testing and documentation to ensure reliable and well-structured services.' }
  ];

  whyUs = [
    { icon: '🧩', title: 'Full-Stack Range', desc: 'Comfortable across front-end, back-end and mobile, so features ship end to end.' },
    { icon: '📡', title: 'Clean, Documented APIs', desc: 'RESTful services designed for clarity, documented with Swagger and tested in Postman.' },
    { icon: '🏢', title: 'Real Team Experience', desc: 'Hands-on work in production teams at Ecoinsoft Solution and KiloIT.' },
    { icon: '📚', title: 'Always Learning', desc: 'Continuously deepening my skills in Spring Boot, NestJS, Flutter and modern tooling.' }
  ];

  industries = [
    { icon: '📊', label: 'Admin Dashboards' },
    { icon: '🔌', label: 'REST APIs & Microservices' },
    { icon: '🛒', label: 'E-Commerce Platforms' },
    { icon: '📱', label: 'Cross-Platform Mobile Apps' },
    { icon: '🧾', label: 'POS & Business Systems' },
    { icon: '📨', label: 'Message Queue Integrations' },
    { icon: '🗄️', label: 'Database Design & Tuning' },
    { icon: '🌐', label: 'Responsive Websites' }
  ];

  faqs = [
    { q: 'Are you open to job offers or freelance projects?', a: 'Yes. I\'m open to full-time developer roles as well as freelance and contract projects. The quickest way to reach me is the contact form below or Telegram.', open: false },
    { q: 'What technology stack do you work with?', a: 'Back-end: Java Spring Boot, Grails/Groovy and NestJS. Front-end: Angular and React. Mobile: Flutter. Data and tooling: MySQL, Redis, RabbitMQ, Docker, Swagger and Postman.', open: false },
    { q: 'What is your educational background?', a: 'I hold a Bachelor\'s degree in Information Technology from the Royal University of Phnom Penh (RUPP).', open: false },
    { q: 'Where are you based?', a: 'I\'m based in Phnom Penh, Cambodia (UTC+7). Feel free to get in touch about on-site or remote opportunities.', open: false }
  ];

  ngAfterViewInit(): void {
    const observer = new IntersectionObserver(
      entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }),
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );
    document.querySelectorAll('#services .reveal').forEach(el => observer.observe(el));
  }

  toggleFaq(faq: any): void {
    if (!faq.open) {
      this.faqs.forEach(f => f.open = false);
    }
    faq.open = !faq.open;
  }

  scrollTo(id: string): void {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  }
}
