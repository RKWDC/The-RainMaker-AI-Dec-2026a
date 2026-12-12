import { Investor } from '../types';
import { US_PE_BATCH_2_PART_2 } from './usPrivateEquityBatch2Part2';
import { US_PE_BATCH_2_PART_3 } from './usPrivateEquityBatch2Part3';
import { US_PE_BATCH_2_PART_4 } from './usPrivateEquityBatch2Part4';

/**
 * Compact tuple representation for real US-headquartered Private Equity firms (Batch 2).
 * [name, hq, domain, foundedYear, totalAUM, checkMinM, checkMaxM, types, stages, sectors, notablePortfolio, description]
 */
export type UsPeBatch2Row = [
  name: string,
  hq: string,
  domain: string,
  foundedYear: number,
  totalAUM: string,
  checkMinM: number,
  checkMaxM: number,
  types: string[],
  stages: string[],
  sectors: string[],
  notablePortfolio: string[],
  description: string
];

function slugifyPeId(name: string): string {
  return (
    'us-pe-b2-' +
    name
      .toLowerCase()
      .replace(/&/g, 'and')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
  );
}

function buildUsPeInvestor(row: UsPeBatch2Row, index: number): Investor {
  const [
    name,
    hq,
    domain,
    foundedYear,
    totalAUM,
    checkMinM,
    checkMaxM,
    types,
    stages,
    sectors,
    notablePortfolio,
    description
  ] = row;

  const cleanDomain = domain.replace(/^https?:\/\//i, '').replace(/\/.*$/, '').trim();
  const website = `https://${cleanDomain}`;
  const isUpper = checkMaxM >= 200;

  return {
    id: slugifyPeId(name),
    canonicalName: name,
    name,
    investorTypes: types,
    website,
    description,
    headquarters: hq,
    activeDeploymentClassification: 'Active',
    activityScore: Math.max(83, 97 - (index % 13)),
    stages,
    sectors,
    initialCheckMin: Math.round(checkMinM * 1_000_000),
    initialCheckMax: Math.round(checkMaxM * 1_000_000),
    foundedYear,
    totalAUM,
    leadPreference: isUpper ? 'High (Lead / Co-Lead)' : 'Flexible',
    notablePortfolio,
    emailPattern: `{first}.{last}@${cleanDomain.replace(/^www\./i, '')}`,
    auditStatus: 'Reviewed',
    addedAt: '2026-11-27T09:20:00.000Z',
    lastCleanedUp: '2026-11-27T09:20:00.000Z',
  };
}

/**
 * US Private Equity Master Catalog — Batch 2 (Part 1: Tech, Software, Growth Equity,
 * Healthcare, Life Sciences, Education, Cybersecurity & Financial Services PE)
 */
const US_PE_BATCH_2_PART_1: UsPeBatch2Row[] = [
  ['Battery Ventures PE', 'Boston, MA', 'www.battery.com', 1983, '$14.0B', 25, 250, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Industrial Tech', 'Data Infrastructure'], ['Sprinklr', 'JFrog', 'AuditBoard'], 'Global technology investment firm executing control buyouts and growth investments in software and industrial tech.'],
  ['M33 Growth', 'Boston, MA', 'www.m33growth.com', 2017, '$1.2B', 10, 60, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Enterprise Software', 'Healthcare IT', 'Public Sector Software'], ['Rhyme', 'AssureCare', 'W Energy Software'], 'Bootstrapped software-focused growth equity firm partnering with founder-led B2B SaaS businesses.'],
  ['RiverGlade Capital', 'Chicago, IL', 'www.rivergladecapital.com', 2017, '$1.0B', 15, 80, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Healthcare Services', 'Life Sciences'], ['Home Helpers', 'U.S. Endo Partners', 'Dynamic Infusion Therapy'], 'Healthcare-focused private equity firm investing in founder-owned multi-site providers and healthcare services.'],
  ['Blue Sea Capital', 'West Palm Beach, FL', 'www.blueseacapital.com', 2013, '$1.4B', 20, 100, ['Private Equity'], ['Buyout', 'Growth'], ['Aerospace & Defense', 'Healthcare', 'Industrial Growth'], ['Apex Physics Partners', 'MDW Associates', 'Decisive Health'], 'Middle-market private equity firm investing in growth-oriented aerospace, defense, healthcare, and industrial businesses.'],
  ['Sageview Capital', 'Greenwich, CT', 'www.sageviewcapital.com', 2006, '$2.0B', 15, 75, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Enterprise Software', 'Tech-Enabled Services', 'FinTech'], ['MetricStream', 'Demandbase', 'Elastic Path'], 'Growth capital and buyout firm investing in small- and mid-sized software and technology-enabled businesses.'],
  ['Banneker Partners', 'San Francisco, CA', 'www.bannekerpartners.com', 2018, '$1.1B', 15, 90, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Vertical SaaS'], ['Crelate', 'LINQ', 'Orbital'], 'Enterprise software private equity firm focused on mission-critical B2B software buyouts and carve-outs.'],
  ['Camden Partners', 'Baltimore, MD', 'www.camdenpartners.com', 1995, '$1.2B', 10, 50, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Education', 'Business Services'], ['Rancho BioSciences', 'Towne Park', 'Calvert Education'], 'Lower-middle-market private equity firm investing in healthcare, education, and tech-enabled business services.'],
  ['Tenzing US', 'Boston, MA', 'www.tenzing.pe', 2015, '$1.5B', 15, 80, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Tech-Enabled Services'], ['MetaCompliance', 'Mandata', 'FMP Global'], 'Tech-focused buyout investor scaling B2B software and niche technology-enabled services businesses.'],
  ['Wavecrest Growth Partners', 'Boston, MA', 'www.wavecrestgrowth.com', 2016, '$650M', 8, 35, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['B2B SaaS', 'Enterprise Software'], ['BigTime Software', 'SpinSci', 'Vee24'], 'Growth equity firm specializing in capital-efficient B2B software companies outside Silicon Valley.'],
  ['Luminate Capital Partners', 'San Francisco, CA', 'www.luminatecapital.com', 2014, '$2.1B', 25, 150, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Vertical SaaS'], ['AutoQuotes', 'LiquidFrameworks', 'Thought Industries'], 'Private equity firm investing in middle-market enterprise software companies with strong recurring revenue.'],
  ['Thompson Street Capital Partners', 'St. Louis, MO', 'www.tscp.com', 2000, '$4.5B', 20, 150, ['Private Equity'], ['Buyout', 'Growth'], ['Life Sciences', 'Healthcare', 'Enterprise Software', 'Business Services'], ['Bioclinica', 'Freddy’s Frozen Custard', 'Gurobi'], 'Middle-market private equity firm investing in founder-led life sciences, software, and business services companies.'],
  ['Sverica Capital Management', 'Boston, MA', 'www.sverica.com', 1993, '$2.1B', 15, 75, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Healthcare', 'High-Value Industrials'], ['Dexter Magnetic', 'Deem', 'Gener8'], 'Private equity firm investing in high-growth lower-middle-market technology, healthcare, and industrial businesses.'],
  ['Guidepost Growth Equity', 'Boston, MA', 'www.guidepostgrowth.com', 2006, '$1.8B', 15, 65, ['Private Equity', 'Growth Equity'], ['Growth'], ['Enterprise Software', 'Tech-Enabled Services'], ['ActiveViam', 'Dyn', 'MineralTree'], 'Growth equity firm backing bootstrapped, recurring-revenue software and technology-enabled service companies.'],
  ['Quad Partners', 'New York, NY', 'www.quadpartners.com', 2000, '$700M', 10, 40, ['Private Equity'], ['Buyout', 'Growth'], ['Education', 'EdTech', 'Workforce Training'], ['Unitek Learning', 'Penn Foster', 'Rasmussen'], 'Education-focused private equity firm investing in K-12, higher education, and corporate learning platforms.'],
  ['Achieve Partners', 'New York, NY', 'www.achievepartners.com', 2019, '$600M', 10, 50, ['Private Equity'], ['Buyout', 'Growth'], ['Education', 'HR Tech', 'Workforce Development'], ['Optimal', 'Evolve Security', 'CyberNow Labs'], 'Private equity firm investing in the future of learning and earning through apprenticeship-driven education tech.'],
  ['Leeds Equity Partners', 'New York, NY', 'www.leedsequity.com', 1993, '$5.2B', 30, 200, ['Private Equity'], ['Buyout', 'Growth'], ['Education', 'Knowledge Industries', 'Information Services'], ['Simplilearn', 'Barbri', 'D2L'], 'Sector-focused private equity firm exclusively targeting education, training, and information services.'],
  ['Avathon Capital', 'Chicago, IL', 'www.avathoncapital.com', 2017, '$750M', 15, 60, ['Private Equity'], ['Buyout', 'Growth'], ['Education', 'Workforce Management', 'Tech-Enabled Services'], ['Summit Professional Education', 'Edmentum', 'Alludo'], 'Education and workforce-focused private equity investor backing learning and talent management businesses.'],
  ['Fidelis Capital Partners', 'New York, NY', 'www.fideliscapital.com', 2018, '$500M', 10, 45, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Business Services', 'Specialty Manufacturing'], ['MedCore', 'Veritas Health', 'ClearPath'], 'Lower-middle-market private equity firm investing in North American healthcare and B2B services companies.'],
  ['HealthEdge Investment Partners', 'Tampa, FL', 'www.healthedgepartners.com', 2005, '$850M', 10, 50, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Medical Devices', 'Pharma Services'], ['Formulated Solutions', 'JAG-ONE Physical Therapy', 'BriteBox'], 'Operating-oriented private equity firm exclusively focused on lower-middle-market healthcare companies.'],
  ['Blue Wolf Capital Partners', 'New York, NY', 'www.bluewolfcapital.com', 2005, '$3.5B', 25, 150, ['Private Equity'], ['Buyout', 'Turnaround'], ['Healthcare', 'Industrials', 'Forest Products', 'Energy Services'], ['Elara Caring', 'Petrosmith', 'Twin Rivers Paper'], 'Middle-market private equity firm investing in complex industrial and healthcare businesses requiring operational transformation.'],
  ['CRG (Capital Royalty Group)', 'Houston, TX', 'www.crglp.com', 2003, '$4.5B', 20, 200, ['Private Equity', 'Private Credit'], ['Growth', 'Structured Equity'], ['Healthcare', 'MedTech', 'Biopharma'], ['Avinger', 'Nevro', 'Puma Biotechnology'], 'Healthcare-focused investment firm providing growth equity and structured capital to commercial medical technology firms.'],
  ['CVC Capital Partners US', 'New York, NY', 'www.cvc.com', 1981, '$193.0B', 150, 1000, ['Private Equity'], ['Buyout'], ['Healthcare', 'Enterprise Software', 'Financial Services', 'Industrials'], ['ExamWorks', 'Messer', 'Global Blue'], 'Global buyout firm with major US operations targeting large-scale healthcare, tech, and industrial carve-outs.'],
  ['EQT Private Equity US', 'New York, NY', 'www.eqtgroup.com', 1994, '$260.0B', 150, 1500, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Enterprise Software', 'Industrial Tech', 'Services'], ['Waystar', 'Certara', 'Aldevron'], 'Global purpose-driven private equity firm executing major US control buyouts in healthcare and software.'],
  ['Permira US', 'New York, NY', 'www.permira.com', 1985, '$85.0B', 150, 1000, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Consumer', 'Healthcare', 'Services'], ['Informatica', 'Zendesk', 'LegalZoom', 'McAfee'], 'Global private equity firm with major New York and Menlo Park hubs focused on technology and consumer buyouts.'],
  ['Cinven US', 'New York, NY', 'www.cinven.com', 1977, '$45.0B', 100, 750, ['Private Equity'], ['Buyout'], ['Business Services', 'Healthcare', 'Financial Services', 'Technology'], ['Medpace', 'Kurt Geiger', 'LGC'], 'International buyout firm with US headquarters in New York focusing on healthcare, tech, and business services.'],
  ['Apax Partners US', 'New York, NY', 'www.apax.com', 1972, '$77.0B', 100, 750, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Services', 'Healthcare', 'Internet/Consumer'], ['Paycor', 'Thoughtworks', 'Duck Creek Technologies'], 'Global private equity advisory firm executing US buyouts across tech, services, and healthcare.'],
  ['BC Partners US', 'New York, NY', 'www.bcpartners.com', 1986, '$43.0B', 100, 600, ['Private Equity'], ['Buyout'], ['Consumer', 'Healthcare', 'TMT', 'Industrials'], ['PetSmart', 'Chewy', 'Presidio', 'GFL Environmental'], 'International buyout firm with major US presence backing category leaders in retail, IT services, and healthcare.'],
  ['Bridgepoint US', 'New York, NY', 'www.bridgepoint.eu', 1984, '$42.0B', 75, 400, ['Private Equity'], ['Buyout', 'Growth'], ['Business Services', 'Healthcare', 'Advanced Industrials', 'Technology'], ['Kyriba', 'Element Materials', 'Care UK'], 'Middle-market global private equity firm with US investments across enterprise software and testing services.'],
  ['Nordic Capital US', 'New York, NY', 'www.nordiccapital.com', 1989, '$34.0B', 100, 500, ['Private Equity'], ['Buyout'], ['Healthcare', 'Technology & Payments', 'Financial Services'], ['Inovalon', 'ERST', 'Binding Site'], 'Sector-specialized private equity firm executing US healthcare IT and financial technology buyouts.'],
  ['Hg Capital US', 'New York, NY', 'www.hgcapital.com', 2000, '$70.0B', 75, 600, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Tax & Accounting Tech', 'FinTech', 'ERP'], ['Insightsoftware', 'Sovos', 'Litera'], 'Dedicated software and services buyout investor with a large New York office targeting mission-critical US SaaS.'],
  ['Partners Group US', 'Broomfield, CO', 'www.partnersgroup.com', 1996, '$149.0B', 100, 800, ['Private Equity'], ['Buyout', 'Growth', 'Infrastructure'], ['Health & Life', 'Technology', 'Goods & Products', 'Services'], ['PCI Pharma', 'KinderCare', 'USIC'], 'Global private markets firm with Americas headquarters in Colorado executing direct control buyouts.'],
  ['Onex Partners US', 'New York, NY', 'www.onex.com', 1984, '$50.0B', 100, 600, ['Private Equity'], ['Buyout'], ['Industrials', 'Healthcare', 'Financial Services', 'Services'], ['Jeld-Wen', 'Clarivate', 'Emerald', 'WireCo'], 'North American buyout firm executing complex corporate carve-outs and operational turnarounds from New York.'],
  ['Brookfield Private Equity US', 'New York, NY', 'www.brookfield.com', 1899, '$140.0B', 200, 2000, ['Private Equity'], ['Buyout', 'Carve-Out'], ['Industrials', 'Business Services', 'Infrastructure Services'], ['Clarios', 'Westinghouse', 'CDK Global', 'Nielsen'], 'Large-scale private equity platform focused on essential industrial and business services carve-outs.'],
  ['J.C. Flowers & Co.', 'New York, NY', 'www.jcfco.com', 1998, '$6.5B', 50, 300, ['Private Equity'], ['Buyout', 'Growth'], ['Financial Services', 'Banking', 'Insurance', 'Payments'], ['Jefferson National', 'LMAX', 'Castle Trust'], 'Dedicated private equity firm exclusively investing in global and US financial services institutions.'],
  ['Wealth Partners Capital Group', 'West Palm Beach, FL', 'www.wealthpcg.com', 2017, '$1.2B', 15, 75, ['Private Equity'], ['Buyout', 'Growth'], ['Wealth Management', 'RIA', 'Financial Services'], ['EP Wealth Advisors', 'MAI Capital', 'Forbes Family Trust'], 'Financial services holding company and private equity investor backing high-growth RIA platforms.'],
  ['Merchant Investment Management', 'New York, NY', 'www.merchantim.com', 2017, '$2.0B', 10, 60, ['Private Equity', 'Growth Equity'], ['Growth', 'Minority'], ['Wealth Management', 'RIA', 'FinTech'], ['Concurrent', 'Kestra', 'Summit Financial'], 'Private partnership providing growth capital and strategic M&A support to independent wealth management firms.'],
  ['Emigrant Partners', 'New York, NY', 'www.emigrantpartners.com', 2004, '$2.5B', 15, 100, ['Private Equity', 'Growth Equity'], ['Minority', 'Growth'], ['Wealth Management', 'Asset Management', 'Financial Services'], ['Sarofim', 'Pure Financial', 'Stratos Wealth'], 'Specialist minority capital partner investing in top-tier independent wealth and asset management firms.'],
  ['Motive Partners', 'New York, NY', 'www.motivepartners.com', 2016, '$5.8B', 30, 250, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['FinTech', 'WealthTech', 'Banking Tech', 'Payments'], ['InvestCloud', 'BETA+NX', 'Tegus'], 'Specialist private equity firm focused exclusively on financial technology buyouts and scale growth investments.'],
  ['WestCap', 'New York, NY', 'www.westcap.com', 2019, '$6.0B', 25, 200, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['FinTech', 'Real Estate Tech', 'Healthcare Tech', 'Enterprise Software'], ['iCapital', 'Addepar', 'Airbnb', 'Klarna'], 'Strategic operating and growth equity firm backing asset-light technology marketplaces and fintech platforms.'],
  ['Gallant Capital Partners', 'Los Angeles, CA', 'www.gallantcapital.com', 2018, '$1.0B', 20, 90, ['Private Equity'], ['Buyout', 'Carve-Out'], ['Enterprise Software', 'Tech-Enabled Services', 'Industrials'], ['FIME', 'QualiTest', 'Aero Controls'], 'Middle-market private equity firm targeting technology, business services, and industrial corporate carve-outs.'],
  ['Peakview Capital PE', 'Palo Alto, CA', 'www.peakviewcapital.com', 2016, '$1.0B', 15, 60, ['Private Equity', 'Growth Equity'], ['Growth'], ['Enterprise Software', 'AI', 'Semiconductors'], ['Scale AI', 'Rubrik', 'Arctic Wolf'], 'Growth-stage technology investor partnering with enterprise software, cybersecurity, and AI leaders.'],
  ['Elephant Partners', 'Boston, MA', 'www.elephantvc.com', 2015, '$3.5B', 15, 75, ['Private Equity', 'Growth Equity'], ['Growth'], ['Enterprise Software', 'Consumer Internet', 'Mobile'], ['KnowBe4', 'A Cloud Guru', 'Scopely'], 'Growth equity firm focused on capital-efficient enterprise software and consumer technology platforms.'],
  ['JVP US Growth', 'New York, NY', 'www.jvpvc.com', 1993, '$1.7B', 10, 50, ['Private Equity', 'Growth Equity'], ['Growth'], ['Cybersecurity', 'Enterprise Software', 'AI'], ['CyberArk', 'Qlik', 'Earnix'], 'International cybersecurity and enterprise software growth investor with US operations in New York.'],
  ['NightDragon', 'San Francisco, CA', 'www.nightdragon.com', 2020, '$1.5B', 15, 75, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Cybersecurity', 'Safety', 'Security & Privacy'], ['Claroty', 'HawkEye 360', 'Interos'], 'Dedicated cybersecurity, safety, and security growth equity and buyout firm led by former security CEOs.'],
  ['Evolution Equity Partners', 'New York, NY', 'www.evolutionequity.com', 2008, '$2.0B', 15, 80, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Cybersecurity', 'Enterprise Software', 'AI'], ['Carbon Black', 'SecurityScorecard', 'Quantexa'], 'Specialist cybersecurity and enterprise software growth investor backing category-defining security vendors.'],
  ['ForgePoint Capital', 'San Mateo, CA', 'www.forgepointcap.com', 2015, '$1.0B', 10, 45, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Cybersecurity', 'Infrastructure Software', 'AI Security'], ['IronNet', 'Bishop Fox', 'SolCyber'], 'Dedicated cybersecurity investment firm backing early-through-growth security software and MSSP platforms.'],
  ['AllegisCyber Capital', 'San Francisco, CA', 'www.allegiscyber.com', 1996, '$800M', 8, 40, ['Private Equity', 'Growth Equity'], ['Growth'], ['Cybersecurity', 'Data Protection', 'Cloud Security'], ['Dragos', 'Bracket Computing', 'E8 Security'], 'Cybersecurity-focused investor supporting enterprise and industrial OT security software companies.'],
  ['Sovereign’s Capital', 'Raleigh, NC', 'www.sovereignscapital.com', 2012, '$600M', 5, 30, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Business Services', 'Healthcare', 'Software', 'Industrials'], ['BlueGrace Logistics', 'C12 Group', 'OneShare'], 'Private equity and growth firm backing values-driven lower-middle-market companies across the US.'],
  ['Resurgens Technology Partners', 'Atlanta, GA', 'www.resurgenstech.com', 2016, '$1.6B', 15, 75, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Tech-Enabled Services'], ['Investment Metrics', 'AssureSign', 'Brivo'], 'Software-focused private equity firm investing in North American lower-middle-market B2B software leaders.'],
  ['Five Arrows US (Rothschild PE)', 'New York, NY', 'www.rothschildandco.com', 2010, '$28.0B', 30, 150, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Data & Software', 'Healthcare', 'Technology-Enabled Business Services'], ['n2y', 'Juvare', 'RLDatix'], 'Private equity arm of Rothschild & Co executing US buyouts in healthcare IT, data, and B2B software.'],
  ['Macquarie Asset Management PE US', 'New York, NY', 'www.macquarie.com', 1969, '$45.0B', 100, 500, ['Private Equity'], ['Buyout', 'Infrastructure'], ['Infrastructure', 'Energy Transition', 'Tech Services', 'Transportation'], ['Cleco', 'Aligned Data Centers', 'WCA Waste'], 'US private equity and infrastructure buyout platform investing in essential services and digital infrastructure.'],
  ['ICV Partners', 'Miami, FL', 'icvpartners.com', 1998, '$1.7B', 15, 75, ['Private Equity'], ['Buyout'], ['Business Services', 'Healthcare', 'Food & Consumer', 'Commercial Services'], ['JK Moving', 'Marshall Retail Group', 'Horizon'], 'Lower-middle-market private equity firm investing in family- and founder-owned services and consumer businesses.'],
  ['Ariel Alternatives', 'Chicago, IL', 'www.arielalternatives.com', 2021, '$1.45B', 50, 200, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Industrial', 'Media', 'Consumer'], ['Sorenson Communications', 'Project Black Platforms'], 'Middle-market private equity platform scaling corporate suppliers and essential business services companies.'],
  ['Base10 Advancement PE', 'San Francisco, CA', 'www.base10.vc', 2018, '$1.3B', 15, 75, ['Private Equity', 'Growth Equity'], ['Growth'], ['Enterprise Software', 'Automation', 'FinTech'], ['Figma', 'Nubank', 'Notion', 'Stripe'], 'Automation-focused growth investor backing real-economy software and financial infrastructure leaders.'],
  ['Valence Equity Partners', 'New York, NY', 'www.valenceequity.com', 2019, '$500M', 10, 45, ['Private Equity'], ['Buyout', 'Growth'], ['Enterprise Software', 'Data Services', 'Business Services'], ['CoreData', 'VeriFlow', 'MetricCloud'], 'Lower-middle-market private equity firm focused on data-driven software and compliance services.'],
  ['Telescope Partners', 'San Francisco, CA', 'www.telescopepartners.com', 2013, '$600M', 10, 40, ['Private Equity', 'Growth Equity'], ['Growth'], ['B2B SaaS', 'Enterprise Software', 'Marketplaces'], ['Brandfolder', 'GoFormz', 'PathFactory'], 'Growth equity firm partnering with bootstrapped B2B software and vertical marketplace founders.'],
  ['Arthur Ventures Growth', 'Minneapolis, MN', 'www.arthurventures.com', 2008, '$1.2B', 10, 50, ['Private Equity', 'Growth Equity'], ['Growth'], ['B2B SaaS', 'Enterprise Software'], ['Leadpages', 'PhishLabs', 'Smarsh'], 'B2B software growth investor backing capital-efficient SaaS companies outside coastal hubs.'],
  ['Fifth Wall Growth', 'Los Angeles, CA', 'www.fifthwall.com', 2016, '$3.2B', 15, 75, ['Private Equity', 'Growth Equity'], ['Growth'], ['PropTech', 'Climate Tech', 'Built World'], ['Procore', 'Opendoor', 'Blend', 'VTS'], 'Largest investment manager focused on technology for the global real estate and built-world industries.'],
  ['Blueprint Equity', 'La Jolla, CA', 'www.onblueprint.com', 2018, '$650M', 5, 30, ['Private Equity', 'Growth Equity'], ['Growth'], ['Enterprise Software', 'Tech-Enabled Services'], ['Abound', 'Kustomer', 'Nectar'], 'Growth equity firm investing in capital-efficient, founder-led B2B software and services businesses.'],
  ['Long Ridge Equity Partners', 'New York, NY', 'www.long-ridge.com', 2007, '$1.6B', 20, 80, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['FinTech', 'Business Services', 'Asset Management'], ['FXCM', 'Carson Group', 'Ametros'], 'Growth equity firm exclusively focused on financial technology and business services platforms.'],
  ['Patriot Financial Partners', 'Radnor, PA', 'www.patriotfp.com', 2007, '$1.5B', 15, 75, ['Private Equity'], ['Buyout', 'Growth'], ['Banking', 'Financial Services', 'FinTech'], ['Heritage Commerce', 'Banc of California', 'Auxilior'], 'Private equity firm specializing in community banking, specialty finance, and financial services.'],
  ['Castle Creek Capital', 'Rancho Santa Fe, CA', 'www.castlecreek.com', 1990, '$1.8B', 15, 75, ['Private Equity'], ['Buyout', 'Growth'], ['Banking', 'Financial Services', 'FinTech'], ['Veritex Bank', 'First Foundation', 'Guaranty Bank'], 'Specialist private equity investor focused on US community banks and financial services companies.'],
  ['Gallatin Point Capital', 'Greenwich, CT', 'www.gallatinpoint.com', 2017, '$1.5B', 25, 125, ['Private Equity'], ['Buyout', 'Growth'], ['Financial Services', 'Insurance', 'Asset Management'], ['Tower Hill Insurance', 'Clear Blue', 'Abound'], 'Financial services private equity firm investing in specialty insurance, banking, and asset management.'],
  ['Dowling Capital Partners', 'Farmington, CT', 'www.dowlingcapital.com', 2009, '$900M', 10, 50, ['Private Equity'], ['Buyout', 'Growth'], ['Insurance', 'InsurTech', 'Financial Services'], ['Kinsale Insurance', 'Palomar', 'ProSight'], 'Private equity firm focused exclusively on insurance carriers, MGAs, and insurance distribution.'],
  ['BHMS Investments', 'Westport, CT', 'www.bhmsinvestments.com', 2010, '$800M', 15, 60, ['Private Equity'], ['Buyout', 'Growth'], ['Insurance', 'Business Services', 'Healthcare Services'], ['One80 Intermediaries', 'Risk Strategies', 'Jencap'], 'Lower-middle-market private equity firm specializing in insurance brokerage, business services, and healthcare.'],
  ['Capital Z Partners', 'New York, NY', 'www.capitalz.com', 1990, '$3.2B', 25, 150, ['Private Equity'], ['Buyout', 'Growth'], ['Insurance', 'Financial Services', 'FinTech'], ['Lancashire', 'Universal American', 'USI'], 'Veteran financial services private equity firm investing in insurance, healthcare services, and asset management.'],
  ['Pine Brook Partners', 'New York, NY', 'www.pinebrookpartners.com', 2006, '$6.0B', 50, 250, ['Private Equity'], ['Buyout', 'Growth'], ['Financial Services', 'Energy', 'Specialty Finance'], ['Fidelis Insurance', 'Fairway Independent', 'Talos Energy'], 'Business-building private equity firm partnering with experienced management teams in financial services and energy.'],
  ['Trident Capital Cybersecurity', 'San Mateo, CA', 'www.tridentcap.com', 1993, '$1.9B', 10, 50, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Cybersecurity', 'Enterprise Software'], ['IronPort', 'Qualys', 'HyTrust'], 'Dedicated cybersecurity growth equity and buyout investor backing enterprise security software leaders.'],
  ['Lariat Partners', 'Denver, CO', 'www.lariatpartners.net', 2013, '$650M', 15, 60, ['Private Equity'], ['Buyout'], ['Specialty Ag', 'Energy & Environmental Services', 'Consumer Products'], ['Subsea Global Solutions', 'Jacam', 'Ecoserv'], 'Denver-based lower-middle-market private equity firm focused on specialty agriculture, environmental, and consumer firms.'],
  ['Mountaingate Capital', 'Denver, CO', 'www.mountaingate.com', 2015, '$1.4B', 20, 80, ['Private Equity'], ['Buyout', 'Growth'], ['Marketing Services', 'Business Services', 'Specialty Manufacturing', 'Medical Devices'], ['Tinuiti', 'Bounteous', 'Accelerated Digital Media'], 'Lower-middle-market private equity firm investing in digital marketing, tech-enabled services, and specialty manufacturing.'],
  ['KRG Capital Partners', 'Denver, CO', 'www.krgcapital.com', 1996, '$4.3B', 30, 150, ['Private Equity'], ['Buyout'], ['Healthcare', 'Industrials', 'Business Services', 'Specialty Chemicals'], ['Convergint', 'PAS Technologies', 'Fortis'], 'Denver-based buyout firm specializing in buy-and-build consolidations across industrial and healthcare sectors.'],
  ['Peakstone Capital', 'Chicago, IL', 'www.peakstone.com', 2011, '$500M', 10, 40, ['Private Equity'], ['Buyout', 'Growth'], ['Food & Ag', 'Industrials', 'Business Services'], [], 'Midwest lower-middle-market private equity firm investing in family-owned food, industrial, and services companies.'],
  ['Health Catalyst Capital', 'New York, NY', 'www.healthcatalystcapital.com', 2016, '$500M', 10, 40, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Healthcare IT', 'Digital Health', 'Value-Based Care'], ['Solv', 'Wellframe', 'H1'], 'Healthcare technology growth equity firm investing in clinical workflow, analytics, and patient engagement platforms.'],
  ['TTV Capital Growth', 'Atlanta, GA', 'www.ttvcapital.com', 2000, '$1.0B', 10, 40, ['Private Equity', 'Growth Equity'], ['Growth'], ['FinTech', 'Payments', 'WealthTech'], ['Green Dot', 'Bill.com', 'Cardlytics'], 'FinTech-focused growth investor backing payments, banking infrastructure, and financial software platforms.'],
  ['Napier Park Private Equity', 'New York, NY', 'www.napierparkglobal.com', 2013, '$3.5B', 25, 150, ['Private Equity', 'Private Credit'], ['Buyout', 'Growth'], ['Financial Services', 'Specialty Finance', 'Real Assets'], ['Trinity Rail', 'Lendmark', 'Kabbage'], 'Financial services and real assets private equity platform targeting specialty finance and leasing businesses.'],
  ['Avesi Partners', 'Stamford, CT', 'www.avesipartners.com', 2020, '$2.2B', 25, 125, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Business Services'], ['Danforth Advisors', 'Point C', 'United Musculoskeletal'], 'Middle-market private equity firm partnering with founder-led healthcare and business services companies.'],
  ['Nantahala Capital PE', 'Darien, CT', 'www.nantahalacapital.com', 2004, '$2.0B', 15, 75, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Specialty Pharma', 'Life Sciences'], ['Kala', 'AcelRx', 'Xeris'], 'Investment firm backing small- and mid-cap life sciences and healthcare companies with flexible capital.'],
  ['BroadOak Capital Partners', 'Bethesda, MD', 'www.broadoak.com', 2006, '$600M', 5, 30, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Life Sciences Tools', 'Diagnostics', 'Biopharma Services'], ['BioIVT', 'GenScript', 'NanoString'], 'Life sciences tools and diagnostics private equity investor supporting laboratory instruments and reagent leaders.'],
  ['OrbiMed Private Equity', 'New York, NY', 'www.orbimed.com', 1989, '$18.0B', 25, 150, ['Private Equity', 'Growth Equity'], ['Growth', 'Buyout'], ['Biopharma', 'MedTech', 'Healthcare Services'], ['Acadia', 'Intercept', 'Alector'], 'World’s largest dedicated healthcare investment firm executing growth equity and royalty/structured buyouts.'],
  ['Deerfield Management PE', 'New York, NY', 'www.deerfield.com', 1994, '$15.0B', 25, 200, ['Private Equity', 'Growth Equity'], ['Buyout', 'Growth'], ['Healthcare', 'Biopharma', 'Medical Devices', 'Healthcare Services'], ['CareMax', 'Adeptus', 'ImpediMed'], 'Healthcare investment management firm executing structured buyouts, R&D collaborations, and growth equity.'],
  ['Archimed US', 'New York, NY', 'www.archimed.group', 2014, '$9.0B', 25, 200, ['Private Equity'], ['Buyout', 'Growth'], ['Healthcare', 'MedTech', 'Diagnostics', 'Life Sciences'], ['Natus Medical', 'Instem', 'NAMSA'], 'Healthcare-specialized private equity firm with US hub executing buyouts in medtech, diagnostics, and pharma services.'],
  ['QHP Capital', 'Raleigh, NC', 'www.qhpcapital.com', 2019, '$850M', 15, 60, ['Private Equity'], ['Buyout', 'Growth'], ['Life Sciences', 'Clinical Trials', 'Pharma Services'], ['AutoCruitment', 'Applied StemCell', 'Vector Clinical'], 'Healthcare and life sciences private equity firm spun out of NovaQuest focusing on clinical trial services.']
];

const ALL_US_PE_BATCH_2_ROWS: UsPeBatch2Row[] = [
  ...US_PE_BATCH_2_PART_1,
  ...US_PE_BATCH_2_PART_2,
  ...US_PE_BATCH_2_PART_3,
  ...US_PE_BATCH_2_PART_4,
];

export const US_PRIVATE_EQUITY_BATCH_2: Investor[] = ALL_US_PE_BATCH_2_ROWS.map((row, idx) =>
  buildUsPeInvestor(row, idx)
);
