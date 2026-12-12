import { CustomerAccount, CustomerContact } from '../types';

export interface GovernmentOfficialContact extends CustomerContact {
  governmentLevel: 'local' | 'state' | 'federal';
  agencyOrJurisdiction: string;
  officialBioUrl?: string;
  signatureAuthority?: string;
  procurementRole?: string;
}

export const GOVERNMENT_CUSTOMER_ACCOUNTS: CustomerAccount[] = [
  // =========================================================================
  // LOCAL / MUNICIPAL & COUNTY LEVEL ACCOUNTS
  // =========================================================================
  {
    id: 'gov-local-austin',
    name: 'City of Austin - Information Technology & Smart Cities',
    description: 'Municipal government entity managing enterprise technology, public safety IT, and smart city infrastructure for Austin, Texas.',
    gtmModel: 'B2B',
    domain: 'austintexas.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Local / Municipal Government & Smart Cities',
    employeeCount: '1000+',
    employeeExact: 16500,
    headquarters: 'Austin, TX',
    estimatedARR: '$110M Annual IT Budget',
    estimatedACV: 85000,
    salesCycleMonths: 5,
    techStack: ['Microsoft Azure Government', 'AWS GovCloud', 'Salesforce Public Sector', 'Cisco', 'Tyler Technologies', 'PostgreSQL'],
    painPoints: [
      'Modernizing legacy municipal citizen services and unified identity management across 30+ city departments',
      'Deploying AI telemetry and IoT edge processing for smart transit and water utility infrastructure without expanding headcount',
      'Meeting Texas StateRAMP and CJIS data residency mandates for municipal cloud software procurements'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-atx-1',
        name: 'Carlos Mendez',
        title: 'Chief Procurement Officer',
        personaType: 'Economic Buyer',
        department: 'Financial Services & Purchasing',
        email: 'carlos.mendez@austintexas.gov',
        phone: '+1 (512) 974-2500',
        linkedIn: 'https://www.linkedin.com/in/carlos-mendez-procurement',
        notes: 'Holds statutory approval authority for municipal software purchases up to $250k. Manages Austin Vendor Connection and local small business inclusion programs.'
      },
      {
        id: 'gov-cont-atx-2',
        name: 'Shirley Erp',
        title: 'Chief Information Security Officer (CISO)',
        personaType: 'Technical Evaluator',
        department: 'Office of Technology & Innovation (OTI)',
        email: 'shirley.erp@austintexas.gov',
        phone: '+1 (512) 974-3200',
        linkedIn: 'https://www.linkedin.com/in/shirley-erp-ciso',
        notes: 'Oversees municipal cyber architecture, StateRAMP certification reviews, and vendor third-party risk assessments.'
      },
      {
        id: 'gov-cont-atx-3',
        name: 'Daniel Culotta',
        title: 'Innovation & Smart Cities Program Director',
        personaType: 'Champion',
        department: 'Communications and Technology Management',
        email: 'daniel.culotta@austintexas.gov',
        phone: '+1 (512) 974-2980',
        linkedIn: 'https://www.linkedin.com/in/danielculotta',
        notes: 'Sponsors dual-use startup pilots and rapid smart-city proof-of-concept deployments with regional innovation grants.'
      }
    ],
    signals: [
      {
        id: 'sig-atx-1',
        title: 'City Council Approves $8.5M Municipal Cloud IT Modernization Initiative',
        summary: 'Austin City Council authorized budget allocation for civic engagement portals and hybrid cloud resiliency.',
        date: '2026-03-15',
        type: 'Funding / Budget Approval',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.austintexas.gov/financeonline/vendor_connection/',
        sourcePublisher: 'Austin City Clerk Records'
      }
    ]
  },
  {
    id: 'gov-local-sf',
    name: 'City & County of San Francisco - Department of Technology (SFGov)',
    description: 'Consolidated city and county technology authority governing telecommunications, cloud architecture, and civic digital infrastructure.',
    gtmModel: 'B2B',
    domain: 'sfgov.org',
    industry: 'Government & Public Sector',
    subIndustry: 'Local / County Government & Digital Services',
    employeeCount: '1000+',
    employeeExact: 31000,
    headquarters: 'San Francisco, CA',
    estimatedARR: '$185M Annual IT Budget',
    estimatedACV: 110000,
    salesCycleMonths: 6,
    techStack: ['AWS GovCloud', 'Microsoft 365 GCC High', 'ServiceNow', 'Snowflake', 'Okta Identity Cloud', 'Oracle'],
    painPoints: [
      'Accelerating digital permitting and human services workflow automation for city residents',
      'Mandatory California State cybersecurity compliance and CJIS standards for public safety software',
      'Vendor consolidation under citywide enterprise master service agreements (MSA)'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'gov-cont-sf-1',
        name: 'Michael Makstman',
        title: 'City Chief Information Officer (CIO) & Executive Director',
        personaType: 'Decision Maker',
        department: 'Department of Technology',
        email: 'michael.makstman@sfgov.org',
        phone: '+1 (415) 581-4000',
        linkedIn: 'https://www.linkedin.com/in/michaelmakstman',
        notes: 'Chairs the Committee on Information Technology (COIT). Directs multi-year municipal digital transformation roadmap.'
      },
      {
        id: 'gov-cont-sf-2',
        name: 'Sailaja Kurella',
        title: 'Director of the Office of Contract Administration & Purchaser',
        personaType: 'Economic Buyer',
        department: 'Office of Contract Administration (OCA)',
        email: 'sailaja.kurella@sfgov.org',
        phone: '+1 (415) 554-6226',
        linkedIn: 'https://www.linkedin.com/in/sailaja-kurella',
        notes: 'Executive authority over citywide technology purchasing schedules, cooperative agreements, and formal RFP evaluations.'
      },
      {
        id: 'gov-cont-sf-3',
        name: 'Tajel Shah',
        title: 'Chief Financial & Commercial Strategy Officer',
        personaType: 'Influencer',
        department: 'City Administrator Office',
        email: 'tajel.shah@sfgov.org',
        phone: '+1 (415) 554-4860',
        linkedIn: 'https://www.linkedin.com/in/tajel-shah',
        notes: 'Evaluates commercial viability and return on investment (ROI) for enterprise SaaS licensing contracts across 50+ departments.'
      }
    ],
    signals: [
      {
        id: 'sig-sf-1',
        title: 'COIT Releases Biennial Information & Communication Technology Plan',
        summary: 'San Francisco prioritizes AI-augmented public services, privacy-preserving analytics, and zero trust security.',
        date: '2026-02-28',
        type: 'Procurement Strategic Plan',
        urgencyLevel: 'High',
        sourceUrl: 'https://sfgov.org/dt/',
        sourcePublisher: 'SF COIT Records'
      }
    ]
  },
  {
    id: 'gov-local-nyc',
    name: 'City of New York - Office of Technology and Innovation (NYC OTI)',
    description: 'Primary technology, broadband, and cybersecurity authority serving 8.5 million residents and 300,000 municipal employees across NYC agencies.',
    gtmModel: 'B2B',
    domain: 'oti.nyc.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Municipal Technology, Cloud & Cybersecurity',
    employeeCount: '1000+',
    employeeExact: 2200,
    headquarters: 'New York, NY',
    estimatedARR: '$1.1B Consolidated Technology Budget',
    estimatedACV: 240000,
    salesCycleMonths: 7,
    techStack: ['Google Cloud Public Sector', 'Microsoft Azure Government', 'Splunk', 'CrowdStrike', 'Salesforce Gov Cloud', 'Kubernetes'],
    painPoints: [
      'Unifying cybersecurity monitoring and defensive telemetry across 140 mayoral agencies and public authorities',
      'Optimizing multi-agency cloud spending through centralized technology acquisition',
      'Rigorous Local Law 144 automated employment and algorithmic auditing compliance'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-nyc-1',
        name: 'Matthew Fraser',
        title: 'Chief Technology Officer of New York City',
        personaType: 'Decision Maker',
        department: 'Office of Technology & Innovation (OTI)',
        email: 'mfraser@oti.nyc.gov',
        phone: '+1 (212) 788-6600',
        linkedIn: 'https://www.linkedin.com/in/matthew-fraser-nyc',
        notes: 'Highest-ranking technology executive in NYC government. Directs citywide enterprise software procurement strategies and AI policies.'
      },
      {
        id: 'gov-cont-nyc-2',
        name: 'Eusebio Forman',
        title: 'Deputy Commissioner for Agency IT Procurement & Contracts',
        personaType: 'Economic Buyer',
        department: 'Procurement Operations & Contract Administration',
        email: 'eforman@oti.nyc.gov',
        phone: '+1 (212) 788-6625',
        linkedIn: 'https://www.linkedin.com/in/eusebio-forman',
        notes: 'Administers NYC PASSPort e-procurement master agreements and negotiates citywide software licensing terms.'
      },
      {
        id: 'gov-cont-nyc-3',
        name: 'Kelly Moan',
        title: 'City Chief Information Security Officer (CISO)',
        personaType: 'Technical Evaluator',
        department: 'NYC Cyber Command',
        email: 'kmoan@cyber.nyc.gov',
        phone: '+1 (212) 788-6700',
        linkedIn: 'https://www.linkedin.com/in/kelly-moan',
        notes: 'Directs NYC Cyber Command. Mandatory sign-off on cloud architecture, SOC2 compliance, and API security ingress.'
      }
    ],
    signals: [
      {
        id: 'sig-nyc-1',
        title: 'NYC OTI Announces Enterprise AI Innovation Challenge for Municipal Workflow',
        summary: 'Seeking commercial SaaS providers to automate administrative backlog with high accuracy and data isolation.',
        date: '2026-03-02',
        type: 'Commercial Tech Pilot',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.nyc.gov/site/oti/index.page',
        sourcePublisher: 'NYC Mayor Office of Technology'
      }
    ]
  },
  {
    id: 'gov-local-chicago',
    name: 'City of Chicago - Department of Assets, Information and Services (AIS)',
    description: 'Central operational and information technology agency for the City of Chicago and Cook County regional infrastructure.',
    gtmModel: 'B2B',
    domain: 'chicago.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Municipal Administration & Digital Infrastructure',
    employeeCount: '1000+',
    employeeExact: 12000,
    headquarters: 'Chicago, IL',
    estimatedARR: '$140M Annual Technology Budget',
    estimatedACV: 95000,
    salesCycleMonths: 5,
    techStack: ['Microsoft Azure Gov', 'Oracle Fusion Cloud', 'Cisco', 'Esri ArcGIS', 'Workday Gov', 'Datadog'],
    painPoints: [
      'Integrating 311 citizen request workflows with municipal dispatch and public works field automation',
      'Modernizing financial and asset management ERP systems across city bureaus',
      'Complying with Illinois Personal Information Protection Act (PIPA) security thresholds'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'gov-cont-chi-1',
        name: 'Nick Lucius',
        title: 'Chief Technology Officer & Commissioner of Technology',
        personaType: 'Decision Maker',
        department: 'Department of Assets, Information and Services',
        email: 'nick.lucius@cityofchicago.org',
        phone: '+1 (312) 744-4000',
        linkedIn: 'https://www.linkedin.com/in/nicklucius',
        notes: 'Key executive leading data-informed governance, cloud migration, and open municipal data APIs for Chicago.'
      },
      {
        id: 'gov-cont-chi-2',
        name: 'Aileen Velazquez',
        title: 'Chief Procurement Officer',
        personaType: 'Economic Buyer',
        department: 'Department of Procurement Services',
        email: 'aileen.velazquez@cityofchicago.org',
        phone: '+1 (312) 744-4900',
        linkedIn: 'https://www.linkedin.com/in/aileen-velazquez-procurement',
        notes: 'Oversees municipal bid solicitations, iSupplier vendor portal, and target-market small business contracting programs.'
      }
    ],
    signals: [
      {
        id: 'sig-chi-1',
        title: 'Chicago Department of Procurement Issues Target Market Technology Solicitation',
        summary: 'Targeted RFP for scalable cloud integration and identity verification software.',
        date: '2026-03-20',
        type: 'RFP Release',
        urgencyLevel: 'Medium',
        sourceUrl: 'https://www.chicago.gov/city/en/depts/dps.html',
        sourcePublisher: 'Chicago Department of Procurement Services'
      }
    ]
  },

  // =========================================================================
  // STATE GOVERNMENT LEVEL ACCOUNTS
  // =========================================================================
  {
    id: 'gov-state-texas-dir',
    name: 'State of Texas - Department of Information Resources (DIR)',
    description: 'Executive state agency delivering technology governance, cybersecurity services, and cooperative purchasing contracts for Texas state agencies, higher education, and SLED.',
    gtmModel: 'B2B',
    domain: 'dir.texas.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Statewide IT Governance & Cooperative Contracting',
    employeeCount: '1000+',
    employeeExact: 450,
    headquarters: 'Austin, TX',
    estimatedARR: '$2.4B Cooperative Technology Contracts Volume',
    estimatedACV: 180000,
    salesCycleMonths: 6,
    techStack: ['Microsoft Azure Gov', 'AWS GovCloud', 'Trellix', 'CrowdStrike', 'Salesforce Gov Cloud', 'ServiceNow'],
    painPoints: [
      'Establishing statewide StateRAMP reciprocity and automated vendor security control verification',
      'Streamlining cooperative purchasing schedules for emerging AI and autonomous software providers',
      'Defending critical state infrastructure against nation-state ransomware vectors'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-txdir-1',
        name: 'Amanda Crawford',
        title: 'Executive Director & Chief Information Officer of Texas',
        personaType: 'Decision Maker',
        department: 'Executive Leadership',
        email: 'amanda.crawford@dir.texas.gov',
        phone: '+1 (512) 475-4700',
        linkedIn: 'https://www.linkedin.com/in/amanda-crawford-texas',
        notes: 'State CIO commanding Texas technology policy, StateRAMP standards, and statewide digital identity initiatives.'
      },
      {
        id: 'gov-cont-txdir-2',
        name: 'Hershel Becker',
        title: 'Chief Procurement Officer',
        personaType: 'Economic Buyer',
        department: 'Chief Procurement Office',
        email: 'hershel.becker@dir.texas.gov',
        phone: '+1 (512) 475-4617',
        linkedIn: 'https://www.linkedin.com/in/hershel-becker',
        notes: 'Authorizes Texas DIR Cooperative Contracts program. An active DIR contract allows any Texas state or local agency to purchase software without a standalone RFP.'
      },
      {
        id: 'gov-cont-txdir-3',
        name: 'Nancy Rainosek',
        title: 'State Chief Information Security Officer (CISO)',
        personaType: 'Technical Evaluator',
        department: 'Chief Information Security Office',
        email: 'nancy.rainosek@dir.texas.gov',
        phone: '+1 (512) 475-4720',
        linkedIn: 'https://www.linkedin.com/in/nancy-rainosek',
        notes: 'Administers Texas StateRAMP and SPECTRUM regional security operations center. Mandates compliance audits for all cloud vendors.'
      }
    ],
    signals: [
      {
        id: 'sig-txdir-1',
        title: 'Texas DIR Opens Cooperative Software Contract Enrollment Cycle',
        summary: 'DIR expands catalog for commercial cloud providers meeting Texas StateRAMP Level 2 requirements.',
        date: '2026-03-10',
        type: 'State Schedule Opening',
        urgencyLevel: 'High',
        sourceUrl: 'https://dir.texas.gov/it-solutions-and-services/buying-through-dir',
        sourcePublisher: 'Texas Department of Information Resources'
      }
    ]
  },
  {
    id: 'gov-state-california-cdt',
    name: 'State of California - Department of Technology (CDT)',
    description: 'Central IT authority responsible for approving, funding, and securing IT initiatives across 140+ California state agencies and constitutional offices.',
    gtmModel: 'B2B',
    domain: 'state.ca.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Statewide Cloud & Digital Strategy',
    employeeCount: '1000+',
    employeeExact: 1100,
    headquarters: 'Sacramento, CA',
    estimatedARR: '$3.8B Annual IT Project Portfolio',
    estimatedACV: 220000,
    salesCycleMonths: 7,
    techStack: ['Microsoft Azure Gov', 'AWS GovCloud', 'Oracle Exadata Cloud', 'Palo Alto Networks', 'Datadog', 'Splunk'],
    painPoints: [
      'Accelerating California GenAI deployment under Executive Order N-12-23 while enforcing strict risk boundaries',
      'Modernizing legacy COBOL mainframe systems in health care and employment development',
      'Enforcing California Software Licensing Program (SLP) volume discount thresholds'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-cdt-1',
        name: 'Liana Bailey-Crimmins',
        title: 'State Chief Information Officer & Director of CDT',
        personaType: 'Decision Maker',
        department: 'Executive Directorate',
        email: 'liana.bailey-crimmins@state.ca.gov',
        phone: '+1 (916) 438-1300',
        linkedIn: 'https://www.linkedin.com/in/liana-bailey-crimmins',
        notes: 'Chairs the California Technology Technology Council. Key decision maker for state enterprise cloud architecture and GenAI pilots.'
      },
      {
        id: 'gov-cont-cdt-2',
        name: 'Tiffany Angulo',
        title: 'Statewide Technology Procurement Division Chief',
        personaType: 'Economic Buyer',
        department: 'Statewide Technology Procurement (STP)',
        email: 'tiffany.angulo@state.ca.gov',
        phone: '+1 (916) 438-1345',
        linkedIn: 'https://www.linkedin.com/in/tiffany-angulo',
        notes: 'Exclusive statutory authority over California state IT contracts exceeding delegated agency thresholds. Directs Cal eProcure.'
      },
      {
        id: 'gov-cont-cdt-3',
        name: 'Vitaliy Panych',
        title: 'State Chief Information Security Officer (CISO)',
        personaType: 'Technical Evaluator',
        department: 'Office of Information Security (OIS)',
        email: 'vitaliy.panych@state.ca.gov',
        phone: '+1 (916) 438-1420',
        linkedIn: 'https://www.linkedin.com/in/vitaliy-panych',
        notes: 'Directs California Cybersecurity Integration Center (Cal-CSIC). Validates zero trust architectures and vendor threat modeling.'
      }
    ],
    signals: [
      {
        id: 'sig-cdt-1',
        title: 'California DGS & CDT Issue Innovation RFP for State Automated Intake',
        summary: 'Statewide procurement initiative for AI-assisted public record processing and workflow acceleration.',
        date: '2026-03-18',
        type: 'State RFP',
        urgencyLevel: 'High',
        sourceUrl: 'https://cdt.ca.gov/procurement/',
        sourcePublisher: 'California Department of Technology'
      }
    ]
  },
  {
    id: 'gov-state-ny-its',
    name: 'State of New York - Office of Information Technology Services (NYS ITS)',
    description: 'Consolidated statewide technology agency delivering computing infrastructure, cybersecurity, and enterprise applications to 50+ NY State agencies.',
    gtmModel: 'B2B',
    domain: 'its.ny.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'State Enterprise Computing & Cloud Operations',
    employeeCount: '1000+',
    employeeExact: 3500,
    headquarters: 'Albany, NY',
    estimatedARR: '$1.2B Annual Operating & Capital IT Budget',
    estimatedACV: 160000,
    salesCycleMonths: 6,
    techStack: ['Microsoft 365 GCC High', 'AWS GovCloud', 'IBM Cloud', 'Cisco', 'SailPoint', 'Snowflake'],
    painPoints: [
      'Enterprise cloud modernization and consolidation across executive agencies and regional bureaus',
      'Defending state elections, transportation, and health networks via the Joint Security Operations Center (JSOC)',
      'Ensuring vendor compliance with NYS OGS centralized software contract umbrellas'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'gov-cont-nyits-1',
        name: 'Dru Rai',
        title: 'Chief Information Officer of New York State',
        personaType: 'Decision Maker',
        department: 'Executive Office',
        email: 'dru.rai@its.ny.gov',
        phone: '+1 (518) 474-5555',
        linkedIn: 'https://www.linkedin.com/in/dru-rai',
        notes: 'Leads digital modernization, statewide IT consolidation, and customer-centric digital services across New York State.'
      },
      {
        id: 'gov-cont-nyits-2',
        name: 'Sean Carroll',
        title: 'Chief Procurement Officer, NYS Office of General Services',
        personaType: 'Economic Buyer',
        department: 'Procurement Services (OGS)',
        email: 'sean.carroll@ogs.ny.gov',
        phone: '+1 (518) 474-3695',
        linkedIn: 'https://www.linkedin.com/in/sean-carroll-ogs',
        notes: 'Oversees centralized NYS umbrella technology contracts. Authorizes software manufacturers for statewide reseller distribution.'
      },
      {
        id: 'gov-cont-nyits-3',
        name: 'Karen Sorady',
        title: 'Chief Information Security Officer',
        personaType: 'Technical Evaluator',
        department: 'Cyber Command & Security Operations',
        email: 'karen.sorady@its.ny.gov',
        phone: '+1 (518) 474-5580',
        linkedIn: 'https://www.linkedin.com/in/karen-sorady',
        notes: 'Leads statewide cyber posture, vulnerability disclosures, and security reviews for commercial cloud integration.'
      }
    ],
    signals: [
      {
        id: 'sig-nyits-1',
        title: 'Governor Hochul Directs NYS ITS to Expand Cloud Native Shared Services',
        summary: 'Executive mandate funding cloud automation, citizen portal upgrades, and statewide zero-trust architecture.',
        date: '2026-02-14',
        type: 'State Budget Priority',
        urgencyLevel: 'Medium',
        sourceUrl: 'https://its.ny.gov/',
        sourcePublisher: 'NYS Division of the Budget'
      }
    ]
  },
  {
    id: 'gov-state-virginia-vita',
    name: 'Commonwealth of Virginia - Virginia Information Technologies Agency (VITA)',
    description: 'Commonwealth technology management agency directing cybersecurity, infrastructure, and IT procurement for over 65 executive branch agencies.',
    gtmModel: 'B2B',
    domain: 'vita.virginia.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'State Cybersecurity & Infrastructure Services',
    employeeCount: '201-1000',
    employeeExact: 280,
    headquarters: 'Richmond, VA',
    estimatedARR: '$450M Annual Agency Spend',
    estimatedACV: 135000,
    salesCycleMonths: 5,
    techStack: ['AWS GovCloud', 'Microsoft Azure Gov', 'Unisys', 'Cisco', 'ServiceNow', 'Palo Alto'],
    painPoints: [
      'Managing multi-supplier IT services integration (MSI) across private contractors and cloud platforms',
      'Accelerating Commonwealth procurement cycles through eVA Virginia electronic procurement portal',
      'Maintaining SEC501 security compliance across agency workloads'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'gov-cont-vita-1',
        name: 'Robert Osmond',
        title: 'Chief Information Officer of the Commonwealth',
        personaType: 'Decision Maker',
        department: 'Executive Directorate',
        email: 'robert.osmond@vita.virginia.gov',
        phone: '+1 (804) 416-6100',
        linkedIn: 'https://www.linkedin.com/in/robert-osmond',
        notes: 'Commonwealth CIO directing enterprise IT strategy, multi-supplier cloud governance, and state artificial intelligence pilots.'
      },
      {
        id: 'gov-cont-vita-2',
        name: 'Michael Leiding',
        title: 'Director of Strategic Sourcing & Procurement',
        personaType: 'Economic Buyer',
        department: 'Supply Chain Management Division',
        email: 'michael.leiding@vita.virginia.gov',
        phone: '+1 (804) 416-6140',
        linkedIn: 'https://www.linkedin.com/in/michael-leiding',
        notes: 'Directs VITA state contract awards, master enterprise agreements, and eVA Virginia marketplace certifications.'
      },
      {
        id: 'gov-cont-vita-3',
        name: 'Michael Watson',
        title: 'Commonwealth Chief Information Security Officer',
        personaType: 'Technical Evaluator',
        department: 'Commonwealth Security & Risk Management',
        email: 'michael.watson@vita.virginia.gov',
        phone: '+1 (804) 416-6200',
        linkedIn: 'https://www.linkedin.com/in/michael-watson-ciso',
        notes: 'Oversees SEC501 standards and incident response readiness across Virginia state government agencies.'
      }
    ],
    signals: [
      {
        id: 'sig-vita-1',
        title: 'Virginia VITA Updates Next-Generation Enterprise Software Sourcing Guidelines',
        summary: 'Streamlined onboarding for dual-use commercial software vendors providing cloud cybersecurity tools.',
        date: '2026-03-24',
        type: 'Policy Update',
        urgencyLevel: 'Medium',
        sourceUrl: 'https://www.vita.virginia.gov/',
        sourcePublisher: 'Commonwealth of Virginia'
      }
    ]
  },

  // =========================================================================
  // NATIONAL / FEDERAL GOVERNMENT LEVEL ACCOUNTS
  // =========================================================================
  {
    id: 'gov-fed-gsa-tts',
    name: 'General Services Administration (GSA) - Technology Transformation Services (TTS)',
    description: 'Federal agency driving public digital transformation, managing 18F engineering, FedRAMP authorization, Centers of Excellence, and GSA Multiple Award Schedules.',
    gtmModel: 'B2B',
    domain: 'gsa.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Federal Civilian Technology Procurement & Modernization',
    employeeCount: '1000+',
    employeeExact: 12000,
    headquarters: 'Washington, DC',
    estimatedARR: '$1.5B Program Operations & Tech Schedule Volume',
    estimatedACV: 350000,
    salesCycleMonths: 6,
    techStack: ['AWS GovCloud (US)', 'Microsoft Azure Government', 'FedRAMP Marketplace', 'GitHub Enterprise', 'Terraform', 'Datadog'],
    painPoints: [
      'Accelerating FedRAMP 2026 modern authorization framework to onboard commercial AI & cyber vendors in weeks instead of years',
      'Scaling digital delivery and zero trust architecture across 40+ federal civilian executive branch agencies',
      'Expanding GSA Multiple Award Schedule (MAS) Information Technology SIN 54151S vendor participation'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-gsa-1',
        name: 'Ann Lewis',
        title: 'Director of Technology Transformation Services (TTS)',
        personaType: 'Decision Maker',
        department: 'Federal Acquisition Service (FAS)',
        email: 'ann.lewis@gsa.gov',
        phone: '+1 (202) 501-0800',
        linkedIn: 'https://www.linkedin.com/in/annclewis',
        notes: 'Directs federal digital transformation across 18F, Presidential Innovation Fellows, and public civic platforms.'
      },
      {
        id: 'gov-cont-gsa-2',
        name: 'Laura Stanton',
        title: 'Assistant Commissioner, Office of Information Technology Category',
        personaType: 'Economic Buyer',
        department: 'Federal Acquisition Service (FAS)',
        email: 'laura.stanton@gsa.gov',
        phone: '+1 (202) 501-1000',
        linkedIn: 'https://www.linkedin.com/in/laura-stanton-gsa',
        notes: 'Oversees GSA Schedule 70 (MAS Information Technology), handling over $30B in annual federal technology contract throughput.'
      },
      {
        id: 'gov-cont-gsa-3',
        name: 'Pete Waterman',
        title: 'FedRAMP Technical Director',
        personaType: 'Technical Evaluator',
        department: 'FedRAMP PMO',
        email: 'pete.waterman@gsa.gov',
        phone: '+1 (202) 501-0820',
        linkedIn: 'https://www.linkedin.com/in/petewaterman',
        notes: 'Authorizes FedRAMP 2026 security boundary baseline reviews, reciprocity with DOD IL4/IL5, and continuous monitoring automation.'
      }
    ],
    signals: [
      {
        id: 'sig-gsa-1',
        title: 'GSA Announces FedRAMP Fast-Track Authorization Pathway for Emerging Tech',
        summary: 'Targeted program allowing commercial software providers to attain federal provisional ATO in expedited 60-day cycles.',
        date: '2026-03-12',
        type: 'Federal Authorization Pathway',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.fedramp.gov/',
        sourcePublisher: 'GSA FedRAMP PMO'
      }
    ]
  },
  {
    id: 'gov-fed-va-oit',
    name: 'Department of Veterans Affairs - Office of Information & Technology (OIT)',
    description: 'Cabinet-level department operating the nation’s largest integrated healthcare network with 9 million enrolled veterans across 1,300 health facilities.',
    gtmModel: 'B2B',
    domain: 'va.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'Federal Healthcare IT, Veterans Benefits & Cloud Operations',
    employeeCount: '1000+',
    employeeExact: 410000,
    headquarters: 'Washington, DC',
    estimatedARR: '$5.8B Federal VA Information Technology Budget',
    estimatedACV: 480000,
    salesCycleMonths: 7,
    techStack: ['AWS GovCloud (US)', 'Microsoft Cloud for Healthcare', 'Oracle Health EHR', 'Salesforce Gov Cloud', 'Palo Alto', 'Kubernetes'],
    painPoints: [
      'Integrating commercial clinical decision support algorithms and veteran telehealth telemetry into the Oracle Health EHR core',
      'Automating veterans disability benefits claims processing with strict privacy-preserving data isolation',
      'Meeting VA National Artificial Intelligence Institute (NAII) ethical AI trustworthiness and Section 508 accessibility criteria'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-va-1',
        name: 'Kurt DelBene',
        title: 'Assistant Secretary for Information and Technology and CIO',
        personaType: 'Decision Maker',
        department: 'Office of Information and Technology (OIT)',
        email: 'kurt.delbene@va.gov',
        phone: '+1 (202) 461-7600',
        linkedIn: 'https://www.linkedin.com/in/kurt-delbene',
        notes: 'Cabinet-level agency CIO commanding the $5.8B VA IT budget. Former Microsoft Executive VP.'
      },
      {
        id: 'gov-cont-va-2',
        name: 'Phil Christy',
        title: 'Deputy Executive Director, Office of Acquisition, Logistics & Construction',
        personaType: 'Economic Buyer',
        department: 'Office of Acquisition Operations',
        email: 'phil.christy@va.gov',
        phone: '+1 (202) 461-8000',
        linkedIn: 'https://www.linkedin.com/in/phil-christy',
        notes: 'Directs VA IT enterprise procurement, T4NG2 contracts, and commercial software acquisition strategy.'
      },
      {
        id: 'gov-cont-va-3',
        name: 'Michael Bowman',
        title: 'Director of Small Business Programs (OSDBU)',
        personaType: 'Champion',
        department: 'Office of Small and Disadvantaged Business Utilization',
        email: 'michael.bowman@va.gov',
        phone: '+1 (202) 461-4300',
        linkedIn: 'https://www.linkedin.com/in/michael-bowman-va',
        notes: 'Champions Service-Disabled Veteran-Owned (SDVOSB) and commercial small business teaming on VA enterprise procurements.'
      }
    ],
    signals: [
      {
        id: 'sig-va-1',
        title: 'VA OIT Releases Multi-Year Digital Health AI Modernization Solicitation',
        summary: 'Commercial software solutions sought for veteran triage automation, claims pipeline speed, and secure clinical messaging.',
        date: '2026-03-05',
        type: 'Federal BAA Solicitation',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.va.gov/oit/',
        sourcePublisher: 'Department of Veterans Affairs'
      }
    ]
  },
  {
    id: 'gov-fed-dhs-cisa',
    name: 'Department of Homeland Security - Cybersecurity and Infrastructure Security Agency (CISA)',
    description: 'Operational lead for federal cybersecurity and the national coordinator for critical infrastructure security and resilience across 16 vital sectors.',
    gtmModel: 'B2B',
    domain: 'cisa.dhs.gov',
    industry: 'Government & Public Sector',
    subIndustry: 'National Cyber Defense & Critical Infrastructure Protection',
    employeeCount: '1000+',
    employeeExact: 3400,
    headquarters: 'Arlington, VA',
    estimatedARR: '$3.1B Annual Federal CISA Appropriation',
    estimatedACV: 390000,
    salesCycleMonths: 6,
    techStack: ['AWS Secret Region', 'AWS GovCloud', 'Microsoft Azure Government Secret', 'Splunk', 'CrowdStrike', 'Tenable', 'Kubernetes'],
    painPoints: [
      'Continuous automated vulnerability management and SBOM (Software Bill of Materials) ingestion across federal civilian agencies',
      'Zero trust architecture implementation and automated telemetry sharing with state and local election infrastructure',
      'Meeting Binding Operational Directive (BOD) mandates for rapid zero-day vulnerability remediation'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-cisa-1',
        name: 'Jen Easterly',
        title: 'Director, Cybersecurity and Infrastructure Security Agency',
        personaType: 'Decision Maker',
        department: 'Office of the Director',
        email: 'director@cisa.dhs.gov',
        phone: '+1 (703) 235-5000',
        linkedIn: 'https://www.linkedin.com/in/jen-easterly',
        notes: 'Leads the nation’s cyber defense agency. Directs public-private cyber partnerships, Joint Cyber Defense Collaborative (JCDC), and critical asset protection.'
      },
      {
        id: 'gov-cont-cisa-2',
        name: 'Brandon Wales',
        title: 'Executive Director',
        personaType: 'Economic Buyer',
        department: 'Office of the Executive Director',
        email: 'brandon.wales@cisa.dhs.gov',
        phone: '+1 (703) 235-5050',
        linkedIn: 'https://www.linkedin.com/in/brandon-wales',
        notes: 'Chief operating officer of CISA. Oversees agency acquisition execution, regional field offices, and operational budget allocations.'
      },
      {
        id: 'gov-cont-cisa-3',
        name: 'Soraya Correa',
        title: 'Strategic Senior Acquisition Advisor',
        personaType: 'Influencer',
        department: 'DHS Chief Procurement Office',
        email: 'soraya.correa@dhs.gov',
        phone: '+1 (202) 447-5400',
        linkedIn: 'https://www.linkedin.com/in/soraya-correa',
        notes: 'Former DHS Chief Procurement Officer. Senior advisor on commercial agile contracting, DHS PIL innovation, and fast-track IT vehicle awards.'
      }
    ],
    signals: [
      {
        id: 'sig-cisa-1',
        title: 'CISA Launches Commercial Tech Evaluation for Autonomous Threat Hunting',
        summary: 'Direct solicitation for machine-speed vulnerability correlation and automated patch testing for civilian agency networks.',
        date: '2026-03-22',
        type: 'National Cyber BAA',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.cisa.gov/',
        sourcePublisher: 'Cybersecurity and Infrastructure Security Agency'
      }
    ]
  },
  {
    id: 'gov-fed-dod-diu',
    name: 'Department of Defense - Defense Innovation Unit (DIU)',
    description: 'Department of Defense organization focused exclusively on fielding commercial technology across the U.S. military at speed through Commercial Solutions Openings (CSOs).',
    gtmModel: 'B2B',
    domain: 'diu.mil',
    industry: 'Government & Public Sector',
    subIndustry: 'Defense Commercial Solutions & Prototyping (DoD)',
    employeeCount: '201-1000',
    employeeExact: 250,
    headquarters: 'Mountain View, CA & Arlington, VA',
    estimatedARR: '$1.2B Commercial Prototyping & Fielding Fund',
    estimatedACV: 650000,
    salesCycleMonths: 4,
    techStack: ['AWS Secret Region', 'Azure Government Secret', 'Palantir AIP / Foundry', 'NVIDIA CUDA', 'Docker', 'Kubernetes'],
    painPoints: [
      'Transitioning proven commercial tech prototypes into full production defense contracts under 10 U.S.C. 4022(f) without recompete',
      'Scaling autonomous uncrewed systems, edge neural inference, and resilient satellite telemetry in contested operating environments',
      'Accelerating DoD Security Technical Implementation Guide (STIG) and Impact Level 5/6 authorization for venture-backed dual-use startups'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-diu-1',
        name: 'Doug Beck',
        title: 'Director, Defense Innovation Unit & Senior Advisor to SecDef',
        personaType: 'Decision Maker',
        department: 'Office of the Secretary of Defense',
        email: 'doug.beck@diu.mil',
        phone: '+1 (650) 813-5800',
        linkedIn: 'https://www.linkedin.com/in/doug-beck-diu',
        notes: 'Reports directly to the Secretary of Defense. Drives the DIU 3.0 strategy for operational scaling of commercial technology into warfighter commands.'
      },
      {
        id: 'gov-cont-diu-2',
        name: 'Cheryl Ingstad',
        title: 'Commercial Operations & Strategic Portfolio Director',
        personaType: 'Champion',
        department: 'Commercial Technology Execution',
        email: 'cheryl.ingstad@diu.mil',
        phone: '+1 (650) 813-5825',
        linkedIn: 'https://www.linkedin.com/in/cheryl-ingstad',
        notes: 'Coordinates prototype evaluations across AI, Space, Energy, Autonomy, Cyber, and Human Systems portfolios.'
      },
      {
        id: 'gov-cont-diu-3',
        name: 'Mike Madsen',
        title: 'Acquisition & Commercial Solutions Opening (CSO) Contracting Lead',
        personaType: 'Economic Buyer',
        department: 'Commercial Acquisition Directorate',
        email: 'mike.madsen@diu.mil',
        phone: '+1 (650) 813-5840',
        linkedIn: 'https://www.linkedin.com/in/mike-madsen-diu',
        notes: 'Expert in 10 U.S.C. 4022 Other Transaction Authority (OTA). Negotiates prototype agreements that transition into non-recompeted FAR production awards.'
      }
    ],
    signals: [
      {
        id: 'sig-diu-1',
        title: 'DIU Issues Open Call for Autonomous Collaborative Platforms & Edge Sensor Mesh',
        summary: 'Commercial Solutions Opening seeking dual-use AI platforms capable of operating in bandwidth-denied environments.',
        date: '2026-03-14',
        type: 'Commercial Solutions Opening (CSO)',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.diu.mil/work-with-us',
        sourcePublisher: 'Defense Innovation Unit'
      }
    ]
  },
  {
    id: 'gov-fed-af-afwerx',
    name: 'Department of the Air Force - AFWERX & AFVentures',
    description: 'Innovation arm of the Department of the Air Force, connecting commercial innovators, dual-use technology startups, and private capital with air and space force operations.',
    gtmModel: 'B2B',
    domain: 'afwerx.af.mil',
    industry: 'Government & Public Sector',
    subIndustry: 'Air & Space Force Innovation, Dual-Use AI & Autonomy',
    employeeCount: '201-1000',
    employeeExact: 350,
    headquarters: 'Wright-Patterson AFB, OH & Austin, TX',
    estimatedARR: '$850M Annual SBIR/STTR & Commercial Matching Capital',
    estimatedACV: 320000,
    salesCycleMonths: 4,
    techStack: ['AWS GovCloud', 'Azure Government', 'DoD Platform One (Iron Bank)', 'Mattermost Gov', 'Kubernetes'],
    painPoints: [
      'Transitioning Phase II SBIR dual-use software into Major Command (MAJCOM) Programs of Record with Phase III sole-source contracts',
      'Containerizing commercial software applications for DoD Platform One Iron Bank secure container registry compliance',
      'Matching private venture capital financing with defense transition matching funds (STRATFI / TACFI)'
    ],
    pipelineStage: 'Lead',
    shortlisted: true,
    contacts: [
      {
        id: 'gov-cont-afw-1',
        name: 'Col. Elliott Leigh',
        title: 'Director, AFWERX & Chief Commercialization Officer of the DAF',
        personaType: 'Decision Maker',
        department: 'Air Force Research Laboratory (AFRL)',
        email: 'elliott.leigh@us.af.mil',
        phone: '+1 (937) 255-0000',
        linkedIn: 'https://www.linkedin.com/in/elliott-leigh',
        notes: 'Directs the Air Force Commercialization Office. Oversees AFVentures Open Topics, Spark, and Prime advanced development.'
      },
      {
        id: 'gov-cont-afw-2',
        name: 'Brian Shen',
        title: 'AFVentures Commercial Investment Lead',
        personaType: 'Champion',
        department: 'AFVentures Directorate',
        email: 'brian.shen@us.af.mil',
        phone: '+1 (937) 255-0045',
        linkedIn: 'https://www.linkedin.com/in/brian-shen-afwerx',
        notes: 'Evaluates dual-use venture-backed companies for Phase II SBIR direct contracts and matching capital acceleration.'
      },
      {
        id: 'gov-cont-afw-3',
        name: 'Major Jason Rathje',
        title: 'Strategic Funding Increase (STRATFI) Portfolio Lead',
        personaType: 'Economic Buyer',
        department: 'Transition Directorate',
        email: 'jason.rathje@us.af.mil',
        phone: '+1 (937) 255-0080',
        linkedIn: 'https://www.linkedin.com/in/jason-rathje',
        notes: 'Structures large-scale $3M–$15M STRATFI/TACFI matching capital awards pairing commercial software with defense mission sponsors.'
      }
    ],
    signals: [
      {
        id: 'sig-afw-1',
        title: 'AFWERX Releases FY26 DAF Open Topic Commercial Solutions Solicitation',
        summary: 'Direct Phase II and Phase III contracting opportunity for commercial cloud, AI, and edge autonomy software.',
        date: '2026-03-01',
        type: 'SBIR / STTR Open Topic',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.afwerx.af.mil/',
        sourcePublisher: 'Department of the Air Force'
      }
    ]
  },
  {
    id: 'gov-fed-dod-disa',
    name: 'Defense Information Systems Agency (DISA) - HaCC & Cyber Operations',
    description: 'Combat support agency that plans, engineers, acquires, fosters, and supports global command and control for defense forces and the White House.',
    gtmModel: 'B2B',
    domain: 'disa.mil',
    industry: 'Government & Public Sector',
    subIndustry: 'Defense Enterprise Cloud & Zero Trust Infrastructure',
    employeeCount: '1000+',
    employeeExact: 8000,
    headquarters: 'Fort Meade, MD',
    estimatedARR: '$4.2B Global Defense Information Network & Cloud Portfolio',
    estimatedACV: 520000,
    salesCycleMonths: 7,
    techStack: ['AWS Secret / Top Secret', 'Microsoft Azure Government Secret', 'Oracle Cloud IL5/IL6', 'Google Distributed Cloud Hosted', 'Trellix'],
    painPoints: [
      'Operationalizing Joint Warfighting Cloud Capability (JWCC) across unclassified (IL2/IL4), secret (IL5/IL6), and top-secret domains',
      'Implementing DoD Zero Trust Architecture Strategy across 4 million endpoints by FY2027',
      'Automating DISA Cloud Authorization Process (CAP) and continuous risk evaluation'
    ],
    pipelineStage: 'Lead',
    shortlisted: false,
    contacts: [
      {
        id: 'gov-cont-disa-1',
        name: 'Lt. Gen. Robert Skinner',
        title: 'Director, Defense Information Systems Agency & Commander, JFHQ-DODIN',
        personaType: 'Decision Maker',
        department: 'Office of the Director',
        email: 'robert.skinner@disa.mil',
        phone: '+1 (301) 225-6000',
        linkedIn: 'https://www.linkedin.com/in/robert-skinner-disa',
        notes: 'Three-star general commanding the enterprise global communications and cyber backbone for the U.S. Armed Forces.'
      },
      {
        id: 'gov-cont-disa-2',
        name: 'Sharon Woods',
        title: 'Director, DISA Hosting and Compute Center (HaCC)',
        personaType: 'Economic Buyer',
        department: 'Hosting & Compute Center',
        email: 'sharon.woods@disa.mil',
        phone: '+1 (301) 225-6120',
        linkedIn: 'https://www.linkedin.com/in/sharon-woods-disa',
        notes: 'Oversees the $9B Joint Warfighting Cloud Capability (JWCC) and commercial cloud onboarding for the Department of Defense.'
      },
      {
        id: 'gov-cont-disa-3',
        name: 'Christopher Barnhurst',
        title: 'Deputy Director of DISA',
        personaType: 'Influencer',
        department: 'Executive Leadership',
        email: 'christopher.barnhurst@disa.mil',
        phone: '+1 (301) 225-6010',
        linkedIn: 'https://www.linkedin.com/in/christopher-barnhurst',
        notes: 'Senior Executive Service leader coordinating DISA financial operations, defense working capital funds, and commercial vendor procurement.'
      }
    ],
    signals: [
      {
        id: 'sig-disa-1',
        title: 'DISA HaCC Releases Technical Industry RFI for Zero Trust Cloud Interconnects',
        summary: 'Seeking commercial software providers to automate continuous credential attestation across multi-cloud defense enclaves.',
        date: '2026-03-16',
        type: 'DoD Technical RFI',
        urgencyLevel: 'High',
        sourceUrl: 'https://www.disa.mil/',
        sourcePublisher: 'Defense Information Systems Agency'
      }
    ]
  }
];

export function getGovernmentCustomerAccounts(level?: 'all' | 'local' | 'state' | 'federal'): CustomerAccount[] {
  if (!level || level === 'all') return GOVERNMENT_CUSTOMER_ACCOUNTS;
  return GOVERNMENT_CUSTOMER_ACCOUNTS.filter(acc => {
    const sub = (acc as any).subIndustry?.toLowerCase() || '';
    if (level === 'local') return sub.includes('local') || sub.includes('municipal') || sub.includes('county');
    if (level === 'state') return sub.includes('state') || sub.includes('statewide');
    if (level === 'federal') return sub.includes('federal') || sub.includes('defense') || sub.includes('dod') || sub.includes('national');
    return true;
  });
}

export function getAllGovernmentOfficials(): { account: CustomerAccount; official: CustomerContact; level: 'local' | 'state' | 'federal' }[] {
  const officials: { account: CustomerAccount; official: CustomerContact; level: 'local' | 'state' | 'federal' }[] = [];
  
  GOVERNMENT_CUSTOMER_ACCOUNTS.forEach(account => {
    const sub = (account as any).subIndustry?.toLowerCase() || '';
    let level: 'local' | 'state' | 'federal' = 'federal';
    if (sub.includes('local') || sub.includes('municipal') || sub.includes('county')) {
      level = 'local';
    } else if (sub.includes('state') || sub.includes('statewide')) {
      level = 'state';
    }

    (account.contacts || []).forEach(contact => {
      officials.push({
        account,
        official: contact,
        level
      });
    });
  });

  return officials;
}
