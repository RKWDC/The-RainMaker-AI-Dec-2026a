import { CustomerAccount } from '../types';

export const DEMO_CUSTOMER_ACCOUNTS: CustomerAccount[] = [
  {
    id: 'cust-datadog',
    name: 'Datadog',
    description: 'Monitoring and security platform for cloud applications and infrastructure.',
    gtmModel: 'B2B',
    domain: 'datadoghq.com',
    industry: 'Cybersecurity',
    subIndustry: 'Cloud Observability & Security',
    employeeCount: '1000+',
    employeeExact: 5200,
    headquarters: 'New York, NY',
    estimatedARR: '$2.1B',
    estimatedACV: 120000,
    salesCycleMonths: 4,
    techStack: ['AWS', 'Kubernetes', 'Go', 'Python', 'Kafka', 'PostgreSQL', 'React'],
    painPoints: [
      'Zero-day neural injection latency in live customer telemetry streams',
      'Scaling SOC2 & FedRAMP boundary verification across 30+ regional clusters'
    ],
    pipelineStage: 'Demo Completed',
    shortlisted: true,
    contacts: [
      {
        id: 'cont-dd-1',
        name: 'Olivier Pomel',
        title: 'Chief Technology Officer',
        personaType: 'Decision Maker',
        department: 'Engineering',
        email: 'olivier@datadoghq.com',
        phone: '+1 (212) 608-8880',
        linkedIn: 'https://www.linkedin.com/in/olivierpomel',
        notes: 'Co-founder & executive technical sponsor. Prefers architectural proof-of-concept benchmarks.'
      },
      {
        id: 'cont-dd-2',
        name: 'Sarah Chen',
        title: 'VP of Cloud Infrastructure',
        personaType: 'Technical Evaluator',
        department: 'Infrastructure',
        email: 'sarah.chen@datadoghq.com',
        phone: '+1 (212) 608-8884',
        linkedIn: 'https://www.linkedin.com/in/sarah-chen-cloud',
        notes: 'Manages Kubernetes clusters and VPC security boundaries across AWS and Azure.'
      }
    ],
    signals: [
      {
        id: 'sig-dd-1',
        title: 'Hiring 18 Cloud Infrastructure Security Engineers',
        category: 'Hiring',
        date: '2026-08-15',
        description: 'Aggressive recruiting drive for distributed zero-trust architects across North America and EMEA.',
        urgencyLevel: 'High',
        sourceUrl: 'https://careers.datadoghq.com',
        sourcePublisher: 'Datadog Talent & Careers Registry'
      },
      {
        id: 'sig-dd-2',
        title: 'FedRAMP High Authorization Renewal',
        category: 'Regulatory & Compliance',
        date: '2026-07-28',
        description: 'Mandatory annual audit requiring strict VPC packet isolation proof.',
        urgencyLevel: 'Medium',
        sourceUrl: 'https://marketplace.fedramp.gov/products/F1603097868',
        sourcePublisher: 'FedRAMP Marketplace Official Registry'
      }
    ]
  },
  {
    id: 'cust-snowflake',
    name: 'Snowflake',
    description: 'The Data Cloud platform enabling thousands of organizations to unite siloed data.',
    gtmModel: 'B2B',
    domain: 'snowflake.com',
    industry: 'Enterprise Software',
    subIndustry: 'Data Warehouse & Cloud Analytics',
    employeeCount: '1000+',
    employeeExact: 6500,
    headquarters: 'Bozeman, MT',
    estimatedARR: '$3.4B',
    estimatedACV: 180000,
    salesCycleMonths: 6,
    techStack: ['AWS', 'Azure', 'GCP', 'Kubernetes', 'Python', 'Java', 'React'],
    painPoints: [
      'Sensitive data masking across generative AI data apps built on Snowflake Cortex',
      'Complex custom VPC proxy setups slowing down client pilots'
    ],
    pipelineStage: 'POC / Trial',
    shortlisted: true,
    contacts: [
      {
        id: 'cont-sn-1',
        name: 'Benoit Dageville',
        title: 'President of Product & Co-founder',
        personaType: 'Decision Maker',
        department: 'Product',
        email: 'benoit@snowflake.com',
        phone: '+1 (406) 551-7800',
        linkedIn: 'https://www.linkedin.com/in/benoit-dageville-90403',
        notes: 'Visionary co-founder leading Cortex AI ecosystem. Key stakeholder for enterprise security.'
      },
      {
        id: 'cont-sn-2',
        name: 'Marcus Vance',
        title: 'Head of Enterprise Security Architecture',
        personaType: 'Technical Evaluator',
        department: 'InfoSec',
        email: 'marcus.vance@snowflake.com',
        phone: '+1 (406) 551-7815',
        linkedIn: 'https://www.linkedin.com/in/marcus-vance-sec',
        notes: 'Requires detailed technical compliance specs and packet flow verification logs.'
      }
    ],
    signals: [
      {
        id: 'sig-sn-1',
        title: 'Enterprise AI Cortex Expansion',
        category: 'Tech Adoption',
        date: '2026-08-22',
        description: 'Rollout of self-hosted enterprise LLM infrastructure across all global customer tenants.',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.snowflake.com/en/data-cloud/cortex/',
        sourcePublisher: 'Snowflake Cortex Architecture Release'
      }
    ]
  },
  {
    id: 'cust-stripe',
    name: 'Stripe',
    description: 'Financial infrastructure platform for businesses of every size.',
    gtmModel: 'B2B',
    domain: 'stripe.com',
    industry: 'Financial Services',
    subIndustry: 'Payments Infrastructure',
    employeeCount: '1000+',
    employeeExact: 7200,
    headquarters: 'South San Francisco, CA',
    estimatedARR: '$4.2B',
    estimatedACV: 150000,
    salesCycleMonths: 5,
    techStack: ['AWS', 'Kubernetes', 'Ruby', 'Java', 'TypeScript', 'React'],
    painPoints: [
      'Maintaining 99.999% uptime with sub-5ms latency on high-frequency payment webhooks',
      'Adversarial prompt injection mitigation in support automation bots'
    ],
    pipelineStage: 'Discovery Scheduled',
    shortlisted: true,
    contacts: [
      {
        id: 'cont-st-1',
        name: 'David Singleton',
        title: 'Chief Technology Officer',
        personaType: 'Decision Maker',
        department: 'Engineering',
        email: 'david.singleton@stripe.com',
        phone: '+1 (650) 459-2000',
        linkedIn: 'https://www.linkedin.com/in/davidsingleton',
        notes: 'Oversees global engineering reliability and developer core architecture.'
      },
      {
        id: 'cont-st-2',
        name: 'Elena Rostova',
        title: 'Director of Developer Platform Security',
        personaType: 'Champion',
        department: 'Security',
        email: 'elena.rostova@stripe.com',
        phone: '+1 (650) 459-2045',
        linkedIn: 'https://www.linkedin.com/in/elena-rostova-sec',
        notes: 'Advocate for zero-latency developer tooling that does not interrupt commit workflows.'
      }
    ],
    signals: [
      {
        id: 'sig-st-1',
        title: 'Global Payment Orchestration Platform Overhaul',
        category: 'Tech Adoption',
        date: '2026-08-10',
        description: 'Upgrading core transaction routing architecture with enhanced compliance safeguards.',
        urgencyLevel: 'High',
        sourceUrl: 'https://stripe.com/newsroom/news',
        sourcePublisher: 'Stripe Newsroom & Payments Architecture'
      }
    ]
  },
  {
    id: 'cust-figma',
    name: 'Figma',
    description: 'Collaborative web-based interface design and prototyping tool.',
    gtmModel: 'B2B',
    domain: 'figma.com',
    industry: 'Enterprise Software',
    subIndustry: 'Design Systems & Developer Tooling',
    employeeCount: '201-1000',
    employeeExact: 950,
    headquarters: 'San Francisco, CA',
    estimatedARR: '$600M',
    estimatedACV: 85000,
    salesCycleMonths: 3,
    techStack: ['AWS', 'TypeScript', 'Rust', 'WebAssembly', 'Datadog', 'React'],
    painPoints: [
      'Multiplayer canvas synchronization latency during peak collaborative editing sessions',
      'Enterprise security audits requiring strict IP and creative asset isolation'
    ],
    pipelineStage: 'Contract Sent',
    shortlisted: true,
    contacts: [
      {
        id: 'cont-fg-1',
        name: 'Dylan Field',
        title: 'Chief Executive Officer & Founder',
        personaType: 'Economic Buyer',
        department: 'Executive',
        email: 'dylan@figma.com',
        phone: '+1 (415) 890-3400',
        linkedIn: 'https://www.linkedin.com/in/dylanfield',
        notes: 'Ultimate economic decision maker. Highly attuned to designer UX and platform speed.'
      },
      {
        id: 'cont-fg-2',
        name: 'Kavita Patel',
        title: 'VP of Platform Engineering',
        personaType: 'Decision Maker',
        department: 'Engineering',
        email: 'kavita.patel@figma.com',
        phone: '+1 (415) 890-3422',
        linkedIn: 'https://www.linkedin.com/in/kavita-patel-eng',
        notes: 'Leads multiplayer infrastructure team. Focused on sub-10ms operational sync.'
      }
    ],
    signals: [
      {
        id: 'sig-fg-1',
        title: 'Figma AI Enterprise Workspace Launch',
        category: 'Tech Adoption',
        date: '2026-08-30',
        description: 'Launched generative design tools requiring real-time content moderation and IP guardrails.',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.figma.com/ai/',
        sourcePublisher: 'Figma AI Documentation & Trust Center'
      }
    ]
  },
  {
    id: 'cust-ramp',
    name: 'Ramp',
    description: 'Ultimate finance automation platform designed to save businesses time and money.',
    gtmModel: 'B2B',
    domain: 'ramp.com',
    industry: 'Financial Services',
    subIndustry: 'Fintech & Spend Management',
    employeeCount: '201-1000',
    employeeExact: 820,
    headquarters: 'New York, NY',
    estimatedARR: '$450M',
    estimatedACV: 65000,
    salesCycleMonths: 3,
    techStack: ['AWS', 'Python', 'FastAPI', 'React', 'PostgreSQL', 'Docker'],
    painPoints: [
      'Extracting and verifying invoice receipt line items with zero hallucinations',
      'Automated SOC2 compliance verification on all third-party banking integrations'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'cont-rm-1',
        name: 'Karim Atiyeh',
        title: 'Chief Technology Officer & Co-founder',
        personaType: 'Decision Maker',
        department: 'Technology',
        email: 'karim@ramp.com',
        phone: '+1 (212) 897-4000',
        linkedIn: 'https://www.linkedin.com/in/karimatiyeh',
        notes: 'Co-founder prioritizing hyper-efficient spend automation and automated reconciliation.'
      },
      {
        id: 'cont-rm-2',
        name: 'Tyler Hayes',
        title: 'Head of Infrastructure Security',
        personaType: 'Technical Evaluator',
        department: 'InfoSec',
        email: 'tyler.hayes@ramp.com',
        phone: '+1 (212) 897-4018',
        linkedIn: 'https://www.linkedin.com/in/tyler-hayes-sec',
        notes: 'Evaluates banking integrations and vendor risk tiering.'
      }
    ],
    signals: [
      {
        id: 'sig-rm-1',
        title: '$150M Series D Round for Enterprise Procurement',
        category: 'Funding',
        date: '2026-07-14',
        description: 'New capital allocation prioritizing enterprise vendor risk management and compliance integrations.',
        urgencyLevel: 'High',
        sourceUrl: 'https://ramp.com/blog/series-d-funding',
        sourcePublisher: 'Ramp Corporate & SEC Disclosures'
      }
    ]
  },
  {
    id: 'cust-cloudflare',
    name: 'Cloudflare',
    description: 'Global cloud network provider building a better and more secure Internet.',
    gtmModel: 'B2B',
    domain: 'cloudflare.com',
    industry: 'Cybersecurity',
    subIndustry: 'Edge Computing & Network Security',
    employeeCount: '1000+',
    employeeExact: 3600,
    headquarters: 'San Francisco, CA',
    estimatedARR: '$1.6B',
    estimatedACV: 140000,
    salesCycleMonths: 5,
    techStack: ['Rust', 'Golang', 'Kubernetes', 'PostgreSQL', 'Datadog'],
    painPoints: [
      'Edge inference latency constraints on Workers AI deployments',
      'Unified enterprise telemetry across 310+ global data centers'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'cont-cf-1',
        name: 'Matthew Prince',
        title: 'CEO & Co-founder',
        personaType: 'Economic Buyer',
        department: 'Executive',
        email: 'matthew@cloudflare.com',
        phone: '+1 (415) 319-8930',
        linkedIn: 'https://www.linkedin.com/in/matthewprince',
        notes: 'Co-founder and CEO. Focused on developer network dominance and Zero Trust security.'
      },
      {
        id: 'cont-cf-2',
        name: 'Dane Knecht',
        title: 'SVP of Emerging Technology & Incubation',
        personaType: 'Champion',
        department: 'Technology',
        email: 'dane@cloudflare.com',
        phone: '+1 (415) 319-8945',
        linkedIn: 'https://www.linkedin.com/in/daneknecht',
        notes: 'Leads Workers AI and serverless platform engineering.'
      }
    ],
    signals: [
      {
        id: 'sig-cf-1',
        title: 'Workers AI Enterprise Gateway Expansion',
        category: 'Tech Adoption',
        date: '2026-08-05',
        description: 'Unveiled zero-trust security mesh for generative models on edge networks.',
        urgencyLevel: 'Medium',
        sourceUrl: 'https://blog.cloudflare.com/workers-ai-platform/',
        sourcePublisher: 'Cloudflare Technical Blog & Press'
      }
    ]
  },
  {
    id: 'cust-retool',
    name: 'Retool',
    description: 'The fastest way to build custom internal software and operational workflows.',
    gtmModel: 'B2B',
    domain: 'retool.com',
    industry: 'Enterprise Software',
    subIndustry: 'Developer Platforms & Internal Tooling',
    employeeCount: '51-200',
    employeeExact: 180,
    headquarters: 'San Francisco, CA',
    estimatedARR: '$110M',
    estimatedACV: 45000,
    salesCycleMonths: 2,
    techStack: ['TypeScript', 'Node.js', 'React', 'PostgreSQL', 'Docker', 'AWS'],
    painPoints: [
      'Self-hosted VPC deployments requiring continuous security auditing and patching',
      'Enforcing granular row-level and column-level data permissions across SQL databases'
    ],
    pipelineStage: 'Discovery Scheduled',
    shortlisted: true,
    contacts: [
      {
        id: 'cont-rt-1',
        name: 'David Hsu',
        title: 'CEO & Founder',
        personaType: 'Decision Maker',
        department: 'Executive',
        email: 'david@retool.com',
        phone: '+1 (415) 906-5500',
        linkedIn: 'https://www.linkedin.com/in/david-hsu-retool',
        notes: 'Founder focused on enterprise self-hosted security and high-velocity workflow builder.'
      }
    ],
    signals: [
      {
        id: 'sig-rt-1',
        title: 'Enterprise Self-Hosted Hardened Release',
        category: 'Tech Adoption',
        date: '2026-08-18',
        description: 'Launching air-gapped on-premise container release for banking and defense clients.',
        urgencyLevel: 'High',
        sourceUrl: 'https://retool.com/products/self-hosted',
        sourcePublisher: 'Retool Enterprise Infrastructure Brief'
      }
    ]
  },
  {
    id: 'cust-brex',
    name: 'Brex',
    description: 'Integrated corporate cards, spend management, and global payments for startups and enterprises.',
    gtmModel: 'B2B',
    domain: 'brex.com',
    industry: 'Financial Services',
    subIndustry: 'Corporate Cards & Banking',
    employeeCount: '201-1000',
    employeeExact: 780,
    headquarters: 'San Francisco, CA',
    estimatedARR: '$380M',
    estimatedACV: 75000,
    salesCycleMonths: 4,
    techStack: ['AWS', 'Kubernetes', 'Elixir', 'React', 'Snowflake', 'Datadog'],
    painPoints: [
      'Cross-border payment compliance and multi-currency ledger reconciliation',
      'Real-time fraud scoring without adding user checkout latency'
    ],
    pipelineStage: 'Closed Won',
    shortlisted: true,
    contacts: [
      {
        id: 'cont-bx-1',
        name: 'Pedro Franceschi',
        title: 'Chief Executive Officer',
        personaType: 'Economic Buyer',
        department: 'Executive',
        email: 'pedro@brex.com',
        phone: '+1 (415) 798-2000',
        linkedIn: 'https://www.linkedin.com/in/pedrofranceschi',
        notes: 'CEO driving enterprise spend management expansion into global multinationals.'
      }
    ],
    signals: [
      {
        id: 'sig-bx-1',
        title: 'Global Enterprise Expansion in Europe and APAC',
        category: 'Hiring',
        date: '2026-07-20',
        description: 'Hiring international regulatory compliance teams across London and Singapore.',
        urgencyLevel: 'Medium',
        sourceUrl: 'https://www.brex.com/journal',
        sourcePublisher: 'Brex Global Expansion Disclosures'
      }
    ]
  }
];
