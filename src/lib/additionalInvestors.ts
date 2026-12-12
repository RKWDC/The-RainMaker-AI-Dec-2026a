import { Investor } from '../types';

export const ADDITIONAL_INVESTORS: Investor[] = [
  {
    id: 'inv-datatribe',
    canonicalName: 'DataTribe',
    investorTypes: ['Venture Capital', 'Startup Foundry'],
    website: 'https://datatribe.com',
    description: 'DataTribe is a startup foundry and venture capital firm that invests in cybersecurity and data science.',
    headquarters: 'Fulton, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 82,
    stages: ['Pre-Seed', 'Seed'],
    sectors: ['Cybersecurity', 'Data Science'],
    initialCheckMin: 2000000,
    initialCheckMax: 4000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'John Funge', title: 'Managing Director', email: 'john.funge@datatribe.com' },
      { name: 'Maurice Boissiere', title: 'Partner', email: 'maurice@datatribe.com' }
    ]
  },
  {
    id: 'inv-bluedelta',
    canonicalName: 'Blue Delta Capital Partners',
    investorTypes: ['Venture Capital', 'Growth Equity'],
    website: 'https://bluedeltacapitalpartners.com',
    description: 'Blue Delta is a growth stage venture capital firm focused on the U.S. Federal Government Services market.',
    headquarters: 'McLean, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 78,
    stages: ['Growth', 'Series B', 'Series C'],
    sectors: ['GovTech', 'Defense', 'Federal Services'],
    initialCheckMin: 15000000,
    leadPreference: 'Follower',
    partners: [
      { name: 'Morgan Higgins', title: 'Partner', email: 'morgan@bluedeltacapitalpartners.com' }
    ]
  },
  {
    id: 'inv-tedco',
    canonicalName: 'TEDCO',
    investorTypes: ['Economic Development', 'Venture Capital'],
    website: 'https://www.tedcomd.com',
    description: 'Maryland Technology Development Corporation (TEDCO) provides funding, resources, and connections to early-stage technology and life sciences companies in Maryland.',
    headquarters: 'Columbia, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 75,
    stages: ['Pre-Seed', 'Seed'],
    sectors: ['Technology', 'Life Sciences', 'General'],
    initialCheckMin: 150000,
    initialCheckMax: 500000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Jack Miner', title: 'C-Suite', email: 'minerj@ccf.org' }
    ]
  },
  {
    id: 'inv-stellantis',
    canonicalName: 'Stellantis Ventures',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://www.stellantis.com/en/technology/stellantis-ventures',
    description: 'Stellantis Ventures is the corporate venture capital fund of Stellantis, investing in early and later-stage startup companies developing innovative technologies for the automotive and mobility sectors.',
    headquarters: 'Poissy, France',
    activeDeploymentClassification: 'Active',
    activityScore: 80,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Automotive', 'Mobility', 'Autonomy'],
    initialCheckMin: 250000,
    initialCheckMax: 20000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Jamie Roberts', title: 'Other', email: 'roberts.jamie2014@gmail.com' }
    ]
  },
  {
    id: 'inv-liquidcapital',
    canonicalName: 'Liquid Capital Group',
    investorTypes: ['Venture Capital'],
    website: 'https://www.liquidcapitalgroup.com',
    headquarters: 'Vienna, VA',
    activeDeploymentClassification: 'Inactive',
    activityScore: 30,
    stages: ['Seed', 'Series A'],
    sectors: ['TMT', 'SaaS', 'Telecom'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Randolph Domolky', title: 'Managing Partner', email: 'rdomolky@liquidcapitalgroup.com' }
    ]
  },
  {
    id: 'inv-r2vc',
    canonicalName: 'R2VC',
    investorTypes: ['Venture Capital'],
    website: 'https://www.r2vc.com',
    headquarters: 'Los Altos, CA',
    activeDeploymentClassification: 'Unknown',
    activityScore: 50,
    stages: ['Seed', 'Series A'],
    sectors: ['Technology'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Roy Erez', title: 'Founding Partner' }
    ]
  },
  {
    id: 'inv-boozallen',
    canonicalName: 'Booz Allen Ventures',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://www.boozallen.com/ventures',
    description: 'Booz Allen Ventures invests in early-stage commercial technologies with clear applications to the federal government and defense sectors.',
    headquarters: 'McLean, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 88,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Defense', 'AI', 'Cybersecurity', 'Federal Infrastructure'],
    leadPreference: 'Follower',
    partners: []
  },
  {
    id: 'inv-ringbolt',
    canonicalName: 'Ringbolt Capital',
    investorTypes: ['Venture Capital'],
    website: 'https://ringboltcapital.com',
    headquarters: 'Herndon, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 65,
    stages: ['Seed'],
    sectors: ['B2B', 'Enterprise Software', 'AI', 'ML'],
    initialCheckMin: 250000,
    initialCheckMax: 1000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Browning Herbert', title: 'Managing Partner', email: 'browning@ringboltcapital.com' }
    ]
  },
  {
    id: 'inv-protego',
    canonicalName: 'Protego Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://www.protegoventures.com',
    description: '$150M Defense Fund based in Israel, dedicated to addressing critical defense and security needs.',
    headquarters: 'Herzliya, Israel',
    activeDeploymentClassification: 'Active',
    activityScore: 90,
    stages: ['Series A', 'Series B'],
    sectors: ['Defense', 'Security'],
    initialCheckMin: 2000000,
    initialCheckMax: 10000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Nir Gilbert', title: 'Principal' },
      { name: 'Lital Leshem', title: 'General Partner' }
    ]
  },
  {
    id: 'inv-verizon',
    canonicalName: 'Verizon Ventures',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://www.verizon.com/about/our-company/what-we-do/verizon-ventures',
    description: 'Verizon Ventures invests in startups driving innovation in 5G, networking, and enterprise technology.',
    headquarters: 'Basking Ridge, NJ',
    activeDeploymentClassification: 'Inactive',
    activityScore: 40,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Telecom', '5G', 'Networking'],
    leadPreference: 'Follower',
    partners: [
      { name: 'Jeff Black', title: 'Partner' }
    ]
  },
  {
    id: 'inv-motorola',
    canonicalName: 'Motorola Solutions',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://www.motorolasolutions.com',
    description: 'Invests in mission-critical communications and public safety technologies.',
    headquarters: 'Chicago, IL',
    activeDeploymentClassification: 'Active',
    activityScore: 78,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Public Safety', 'Communications'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Jason Winkler', title: 'C-Suite', email: 'jason.winkler@motorolasolutions.com' }
    ]
  },
  {
    id: 'inv-tdf',
    canonicalName: 'TDF Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://tdfventures.com',
    description: 'TDF Ventures is a venture capital firm that invests in enterprise software, IT infrastructure, and communications startups.',
    headquarters: 'Chevy Chase, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 82,
    stages: ['Seed', 'Series A'],
    sectors: ['IT Infrastructure', 'Cybersecurity', 'SaaS', 'Telecom'],
    initialCheckMin: 500000,
    initialCheckMax: 5000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'James Pastoriza', title: 'Partner', email: 'james.pastoriza@tdfventures.com' },
      { name: 'Dennis Ainge', title: 'Partner' }
    ]
  },
  {
    id: 'inv-jal',
    canonicalName: 'JAL Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://jalventures.com',
    description: 'JAL Ventures is an Israeli VC focusing on deep tech, defense, and communications.',
    headquarters: 'Tel Aviv, Israel',
    activeDeploymentClassification: 'Active',
    activityScore: 84,
    stages: ['Series A', 'Series B'],
    sectors: ['Deep Tech', 'Defense', 'Communications'],
    initialCheckMin: 2000000,
    initialCheckMax: 5000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Miriam Bashan', title: 'Principal', email: 'miriam@jalventures.com' }
    ]
  },
  {
    id: 'inv-cerberus',
    canonicalName: 'Cerberus Ventures',
    investorTypes: ['Private Equity', 'Venture Capital'],
    website: 'https://www.cerberus.com',
    description: 'Securing essential infrastructure with strategic defense and industrial fits.',
    headquarters: 'New York, NY',
    activeDeploymentClassification: 'Active',
    activityScore: 86,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Infrastructure', 'Defense'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Josh Heatley', title: 'Managing Director', email: 'info@cerberus-ventures.com' },
      { name: 'Dave Lobosco', title: 'Managing Director' }
    ]
  },
  {
    id: 'inv-blackprism',
    canonicalName: 'Black Prism Capital Partners',
    investorTypes: ['Venture Capital'],
    website: 'https://blackprism.vc',
    description: 'Pure-play defense VC in DC, with direct alignment with defense/tactical private 5G.',
    headquarters: 'Washington, DC',
    activeDeploymentClassification: 'Active',
    activityScore: 78,
    stages: ['Seed', 'Series A'],
    sectors: ['Defense', 'Tactical 5G'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Steven Miller', title: 'Managing Partner', email: 'steven.miller@blackprism.vc' }
    ]
  },
  {
    id: 'inv-sinewave',
    canonicalName: 'SineWave',
    investorTypes: ['Venture Capital'],
    website: 'https://sinewave.vc',
    description: 'Dual-use tech for commercial + government in data, cybersecurity, compute, and 5G.',
    headquarters: 'San Francisco, CA',
    activeDeploymentClassification: 'Active',
    activityScore: 88,
    stages: ['Seed', 'Series A'],
    sectors: ['Dual-Use', 'Cybersecurity', '5G'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Yanev Suissa', title: 'Founder / Co-Founder', email: 'yanev@sinewave.vc' }
    ]
  },
  {
    id: 'inv-lightshed',
    canonicalName: 'LightShed Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://lightshedvc.com',
    description: 'TMT (tech/media/telecom) + govtech. Telecom-native investor.',
    headquarters: 'New York, NY',
    activeDeploymentClassification: 'Active',
    activityScore: 75,
    stages: ['Seed', 'Series A'],
    sectors: ['TMT', 'Telecom', 'GovTech'],
    initialCheckMin: 250000,
    initialCheckMax: 7000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Xavier Parkmond', title: 'Angel Investor', email: 'xavier@lightshedvc.com' }
    ]
  },
  {
    id: 'inv-frankenbuild',
    canonicalName: 'Frankenbuild Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://frankenbuild.com',
    description: 'Space tech, infrastructure, manufacturing. Hardware-infra thesis.',
    headquarters: 'Quincy, MA',
    activeDeploymentClassification: 'Active',
    activityScore: 72,
    stages: ['Seed', 'Series A'],
    sectors: ['Space Tech', 'Infrastructure', 'Hardware'],
    initialCheckMin: 200000,
    initialCheckMax: 1000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Cvic Innocent', title: 'Managing Partner', email: 'cvic@frankenbuild.com' }
    ]
  },
  {
    id: 'inv-squadra',
    canonicalName: 'Squadra Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://squadra.vc',
    description: 'Enterprise infrastructure, cybersecurity, defense tech in the Mid-Atlantic.',
    headquarters: 'Baltimore, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 91,
    stages: ['Seed', 'Series A'],
    sectors: ['Enterprise Infrastructure', 'Cybersecurity', 'Defense Tech'],
    initialCheckMin: 1000000,
    initialCheckMax: 4000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Margaret Roth', title: 'VP / Principal', email: 'margaret@squadra.vc' }
    ]
  },
  {
    id: 'inv-stratos',
    canonicalName: 'Stratos Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://stratos-vc.com',
    description: 'Resilience Capitalism: National Security, Strategic Industrial Strength, and Civil Resilience.',
    headquarters: 'Tel Aviv, Israel',
    activeDeploymentClassification: 'Active',
    activityScore: 89,
    stages: ['Seed', 'Series A'],
    sectors: ['National Security', 'Defense'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Aviad Grinfeld', title: 'General Partner', email: 'aviad@stratos-vc.com' }
    ]
  },
  {
    id: 'inv-lavrock',
    canonicalName: 'Lavrock Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://lavrockvc.com',
    description: 'Intel, national security, defense infrastructure. Strong telecom+defense alignment.',
    headquarters: 'Arlington, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 85,
    stages: ['Seed', 'Series A'],
    sectors: ['National Security', 'Defense Infrastructure'],
    initialCheckMin: 2000000,
    initialCheckMax: 4000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Stephen Smoot', title: 'Partner', email: 'smoot@lavrockvc.com' },
      { name: 'Alex Poulin', title: 'Partner' }
    ]
  },
  {
    id: 'inv-mendoza',
    canonicalName: 'Mendoza Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://mendoza-ventures.com',
    description: 'Explicitly invests in dual-use companies; AI, cyber, manufacturing.',
    headquarters: 'Boston, MA',
    activeDeploymentClassification: 'Active',
    activityScore: 78,
    stages: ['Seed', 'Series A'],
    sectors: ['Dual-Use', 'AI', 'Cyber'],
    initialCheckMin: 1000000,
    initialCheckMax: 4000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Senofer Mendoza', title: 'Managing Partner', email: 'senofer@mendoza-ventures.com' },
      { name: 'Adrian Mendoza', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-rsquared',
    canonicalName: 'Rsquared VC',
    investorTypes: ['Venture Capital'],
    website: 'https://www.rsquaredvc.com',
    description: 'Public safety, communications, autonomy.',
    headquarters: 'McLean, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 80,
    stages: ['Seed', 'Series A'],
    sectors: ['Public Safety', 'Communications'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Jeff Eggers', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-gulatech',
    canonicalName: 'Gula Tech Adventures',
    investorTypes: ['Venture Capital'],
    website: 'https://gula.tech',
    description: 'Cyber and national-security infrastructure.',
    headquarters: 'Ellicott City, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 83,
    stages: ['Seed', 'Series A'],
    sectors: ['Cybersecurity', 'National Security'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Cyndi Gula', title: 'Managing Partner', email: 'cyndi.gula@gulatechadventures.com' }
    ]
  },
  {
    id: 'inv-veteran',
    canonicalName: 'Veteran Ventures Capital',
    investorTypes: ['Venture Capital'],
    website: 'https://veteranventures.us',
    description: 'Vet-led; hardware focus (drones, sensing). DC-based.',
    headquarters: 'Tysons, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 79,
    stages: ['Seed', 'Series A'],
    sectors: ['Defense', 'Hardware', 'Sensors'],
    initialCheckMin: 500000,
    initialCheckMax: 1000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Josh Weed', title: 'Managing Partner', email: 'josh@veteranventures.us' }
    ]
  },
  {
    id: 'inv-razorsedge',
    canonicalName: 'Razor\'s Edge Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://razorsedge.com',
    description: 'Focused exclusively on dual-use and national security tech at early stages.',
    headquarters: 'Reston, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 87,
    stages: ['Seed', 'Series A'],
    sectors: ['Dual-use', 'National Security'],
    initialCheckMin: 100000,
    initialCheckMax: 5000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Mark Spoto', title: 'Co-Founder & Managing Partner', email: 'mspoto@razorsvc.com' }
    ]
  },
  {
    id: 'inv-costanoa',
    canonicalName: 'Costanoa Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://costanoavc.com',
    description: 'Seed & Series A infrastructure, national security.',
    headquarters: 'Palo Alto, CA',
    activeDeploymentClassification: 'Active',
    activityScore: 92,
    stages: ['Seed', 'Series A'],
    sectors: ['Infrastructure', 'National Security'],
    initialCheckMin: 2000000,
    initialCheckMax: 5000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: []
  },
  {
    id: 'inv-harpoon',
    canonicalName: 'Harpoon Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://harpoon.vc',
    description: 'Broad deep tech, defense, enterprise infrastructure.',
    headquarters: 'San Diego, CA',
    activeDeploymentClassification: 'Active',
    activityScore: 88,
    stages: ['Seed', 'Series A'],
    sectors: ['Deep Tech', 'Defense', 'Enterprise Infrastructure'],
    initialCheckMin: 100000,
    initialCheckMax: 5000000,
    leadPreference: 'Flexible',
    partners: []
  },
  {
    id: 'inv-newnorth',
    canonicalName: 'New North Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://newnorthventures.com',
    description: 'Dual-use, resilience, networking infrastructure, national security. Strong thesis match.',
    headquarters: 'Manchester, NH',
    activeDeploymentClassification: 'Active',
    activityScore: 86,
    stages: ['Seed', 'Series A'],
    sectors: ['Dual-use', 'Networking', 'National Security'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Jeremy', title: 'Partner', email: 'jeremy@newnorthventures.com' }
    ]
  },
  {
    id: 'inv-paladin',
    canonicalName: 'Paladin Capital Group',
    investorTypes: ['Venture Capital', 'Growth Equity'],
    website: 'https://paladincapgroup.com',
    description: 'Cybersecurity (Seed to Series B). Established defense/cyber growth fund.',
    headquarters: 'Washington, DC',
    activeDeploymentClassification: 'Active',
    activityScore: 94,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Cybersecurity', 'Defense'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: []
  },
  {
    id: 'inv-shield',
    canonicalName: 'Shield Capital',
    investorTypes: ['Venture Capital'],
    website: 'https://shieldcap.com',
    description: 'AI, cybersecurity, space, autonomy — leading dual-use fund.',
    headquarters: 'San Francisco, CA',
    activeDeploymentClassification: 'Active',
    activityScore: 93,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['AI', 'Cybersecurity', 'Space', 'Autonomy', 'Dual-use'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'David Rothzeid', title: 'VP / Principal', email: 'drothzeid@shieldcap.com' }
    ]
  },
  {
    id: 'inv-iqt',
    canonicalName: 'In-Q-Tel',
    investorTypes: ['Strategic Investor', 'Venture Capital'],
    website: 'https://iqt.org',
    description: 'National security, intelligence, infrastructure. Strong telecom + nat-sec alignment.',
    headquarters: 'Arlington, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 95,
    stages: ['Seed', 'Series A', 'Series B', 'Growth'],
    sectors: ['National Security', 'Intelligence', 'Infrastructure'],
    initialCheckMin: 1000000,
    initialCheckMax: 10000000,
    leadPreference: 'Follower',
    partners: [
      { name: 'Joel Meredith', title: 'Partner', email: 'jmeredith@iqt.org' }
    ]
  },
  {
    id: 'inv-8vc',
    canonicalName: '8VC',
    investorTypes: ['Venture Capital'],
    website: 'https://8vc.com',
    description: 'Infrastructure, public safety, networking. Portfolio incl. Citizen and Nile.',
    headquarters: 'Austin, TX',
    activeDeploymentClassification: 'Active',
    activityScore: 96,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Infrastructure', 'Public Safety', 'Networking'],
    initialCheckMin: 1000000,
    initialCheckMax: 20000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Alex Kolicich', title: 'Founding Partner', email: 'alex@8vc.com' },
      { name: 'J Moshkovich', title: 'Partner', email: 'jmoshkovich@8vc.com' }
    ]
  },
  {
    id: 'inv-marlinspike',
    canonicalName: 'Marlin Spike',
    investorTypes: ['Venture Capital'],
    website: 'https://marlinspike.us',
    description: 'Defense tech.',
    headquarters: 'Arlington, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 78,
    stages: ['Seed', 'Series A'],
    sectors: ['Defense'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Neil Keegan', title: 'CEO', email: 'neil@marlinspike.us' }
    ]
  },
  {
    id: 'inv-scout',
    canonicalName: 'Scout VC',
    investorTypes: ['Venture Capital'],
    website: 'https://www.scout.vc',
    description: 'AI/ML, security, space & aerospace, advanced materials. DC-based dual-use investor.',
    headquarters: 'Austin, TX',
    activeDeploymentClassification: 'Active',
    activityScore: 82,
    stages: ['Seed', 'Series A'],
    sectors: ['AI/ML', 'Security', 'Aerospace', 'Dual-use'],
    initialCheckMin: 2000000,
    initialCheckMax: 3000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Zach Beecher', title: 'Partner', email: 'zach@scout.vc' }
    ]
  },
  {
    id: 'inv-dcvc',
    canonicalName: 'DCVC (Data Collective)',
    investorTypes: ['Venture Capital'],
    website: 'https://dcvc.com',
    description: 'Defense and deep tech',
    headquarters: 'Palo Alto, CA',
    activeDeploymentClassification: 'Active',
    activityScore: 94,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Deep Tech', 'Defense', 'AI'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: []
  },
  {
    id: 'inv-generalcatalyst',
    canonicalName: 'General Catalyst',
    investorTypes: ['Venture Capital', 'Growth Equity'],
    website: 'https://generalcatalyst.com',
    description: 'Explicitly lists "defense and intelligence" as a core investment thesis alongside AI and industrials; manages $43B+ AUM.',
    headquarters: 'Cambridge, MA',
    activeDeploymentClassification: 'Active',
    activityScore: 99,
    stages: ['Seed', 'Series A', 'Series B', 'Growth'],
    sectors: ['Defense', 'Intelligence', 'AI', 'Industrials'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: []
  },
  {
    id: 'inv-americasfrontier',
    canonicalName: 'America\'s Frontier Fund',
    investorTypes: ['Venture Capital'],
    website: 'https://www.americasfrontier.com',
    description: 'National security-focused; part of Paladin\'s coalition and backed by bipartisan policy figures.',
    headquarters: 'Arlington, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 88,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['National Security'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: []
  },
  {
    id: 'inv-silentventures',
    canonicalName: 'Silent Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://www.silent.vc',
    description: 'Dallas-based firm that specializes exclusively in aerospace, defense, and national security with 10+ deals since 2021.',
    headquarters: 'Dallas, TX',
    activeDeploymentClassification: 'Active',
    activityScore: 84,
    stages: ['Seed', 'Series A'],
    sectors: ['Aerospace', 'Defense', 'National Security'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: []
  },
  {
    id: 'inv-rtx',
    canonicalName: 'RTX Ventures',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://www.rtx.com',
    description: 'Corporate VC arm of RTX (formerly Raytheon); strategic backer with deep access to defense procurement channels.',
    headquarters: 'Arlington, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 90,
    stages: ['Series A', 'Series B'],
    sectors: ['Defense', 'Aerospace'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Roman Mueller', title: 'Exec director', email: 'roman.mueller@utc.com' },
      { name: 'Daniel Ateya', title: 'Managing Director', email: 'daniel.ateya@utc.com' }
    ]
  },
  {
    id: 'inv-point72',
    canonicalName: 'P72 Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://p72.vc',
    description: 'Made 3 defense investments in early 2024 including Rune Technologies, Overland AI, and CX2.',
    headquarters: 'New York, NY',
    activeDeploymentClassification: 'Active',
    activityScore: 92,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Defense Tech'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Chris Morales', title: 'Partner, Head of Defense Tech' }
    ]
  },
  {
    id: 'inv-eclipse',
    canonicalName: 'Eclipse Capital',
    investorTypes: ['Venture Capital'],
    website: 'https://eclipse.vc',
    description: 'Just raised $1.3B specifically to double down on AI infrastructure, manufacturing, robotics, and defense.',
    headquarters: 'Palo Alto, CA',
    activeDeploymentClassification: 'Active',
    activityScore: 95,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['AI Infrastructure', 'Manufacturing', 'Robotics', 'Defense'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Lior Susan', title: 'Founding Partner', email: 'lior@eclipse.vc' }
    ]
  }
];
