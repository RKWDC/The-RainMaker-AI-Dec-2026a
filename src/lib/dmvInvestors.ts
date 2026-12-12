import { Investor } from '../types';

export const DMV_INVESTORS: Investor[] = [
  {
    id: 'inv-revolution',
    canonicalName: 'Revolution / Revolution Growth',
    investorTypes: ['Venture Capital', 'Growth Equity'],
    website: 'https://revolution.com',
    description: 'Washington DC-based investment firm founded by Steve Case, focusing on consumer tech and scaling companies outside of Silicon Valley.',
    headquarters: 'Washington, DC',
    activeDeploymentClassification: 'Active',
    activityScore: 85,
    stages: ['Seed', 'Series A', 'Series B', 'Growth'],
    sectors: ['Consumer Tech', 'Enterprise Software'],
    initialCheckMin: 4000000,
    initialCheckMax: 8000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Steve Case', title: 'Chairman & CEO' },
      { name: 'Tige Savage', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-whp',
    canonicalName: 'Washington Harbour Partners',
    investorTypes: ['Venture Capital', 'Private Equity'],
    website: 'https://washingtonharbour.com',
    description: 'Investment firm specializing in defense tech, space, govtech, and cybersecurity through growth PE and venture capital.',
    headquarters: 'Washington, DC',
    activeDeploymentClassification: 'Active',
    activityScore: 92,
    stages: ['Series A', 'Series B', 'Growth', 'Buyout'],
    sectors: ['Defense Tech', 'Space', 'GovTech', 'Cybersecurity'],
    initialCheckMin: 15000000,
    initialCheckMax: 75000000,
    leadPreference: 'High (Lead / Co-Lead)',
    notablePortfolio: ['Northwood Space', 'Outpost Mission Services'],
    partners: [
      { name: 'Mina Faltas', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-cambercreek',
    canonicalName: 'Camber Creek',
    investorTypes: ['Venture Capital'],
    website: 'https://cambercreek.com',
    description: 'Venture capital firm focused exclusively on real estate technology (Proptech).',
    headquarters: 'Washington, DC',
    activeDeploymentClassification: 'Active',
    activityScore: 88,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Real Estate Technology', 'Proptech'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Casey Berman', title: 'Managing Partner' },
      { name: 'Jeffrey Berman', title: 'Partner' }
    ]
  },
  {
    id: 'inv-columbiacapital',
    canonicalName: 'Columbia Capital',
    investorTypes: ['Venture Capital', 'Growth Equity'],
    website: 'https://colcap.com',
    description: 'Venture capital firm investing in communications, media, and enterprise IT sectors.',
    headquarters: 'Alexandria, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 90,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Wireless', 'Broadband', 'Media', 'Enterprise IT'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'John Siegel', title: 'Partner' }
    ]
  },
  {
    id: 'inv-qed',
    canonicalName: 'QED Investors',
    investorTypes: ['Venture Capital'],
    website: 'https://qedinvestors.com',
    description: 'Premier venture capital firm focused on investing in disruptive financial services companies (Fintech).',
    headquarters: 'Alexandria, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 95,
    stages: ['Seed', 'Series A', 'Series B', 'Growth'],
    sectors: ['Fintech'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Nigel Morris', title: 'Managing Partner' },
      { name: 'Frank Rotman', title: 'Founding Partner' }
    ]
  },
  {
    id: 'inv-edison',
    canonicalName: 'Edison Partners',
    investorTypes: ['Growth Equity'],
    website: 'https://edisonpartners.com',
    description: 'Growth equity firm focusing on technology-enabled solutions in fintech, healthcare IT, and enterprise software.',
    headquarters: 'McLean, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 89,
    stages: ['Growth'],
    sectors: ['Fintech', 'Healthcare IT', 'Enterprise Software'],
    initialCheckMin: 15000000,
    initialCheckMax: 175000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Chris Sugden', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-sandscapital',
    canonicalName: 'Sands Capital Ventures',
    investorTypes: ['Venture Capital', 'Growth Equity'],
    website: 'https://sandscapital.com',
    description: 'Venture arm of Sands Capital, investing in innovative life sciences and technology businesses.',
    headquarters: 'Arlington, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 86,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Life Sciences', 'Technology'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Michael Raab', title: 'Partner' }
    ]
  },
  {
    id: 'inv-grotech',
    canonicalName: 'GroTech Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://grotech.com',
    description: 'Early-stage venture capital firm investing in B2B software, cybersecurity, and fintech.',
    headquarters: 'Vienna, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 82,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['B2B Software', 'Cybersecurity', 'Fintech', 'Supply Chain'],
    initialCheckMin: 500000,
    initialCheckMax: 5000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Lawson DeVries', title: 'Managing General Partner' }
    ]
  },
  {
    id: 'inv-nextgen',
    canonicalName: 'NextGen Venture Partners',
    investorTypes: ['Venture Capital'],
    website: 'https://nextgenvp.com',
    description: 'Network-driven venture firm investing in early-stage SaaS, healthtech, and fintech companies.',
    headquarters: 'Baltimore, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 80,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['B2B SaaS', 'Healthtech', 'Fintech', 'Data', 'Robotics'],
    initialCheckMin: 500000,
    initialCheckMax: 5000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Dan Mindus', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-catalio',
    canonicalName: 'Catalio Capital Management',
    investorTypes: ['Venture Capital'],
    website: 'https://cataliocapital.com',
    description: 'Multi-strategy life sciences investment firm focusing on breakthrough biomedical technology.',
    headquarters: 'Baltimore, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 87,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Biomedical Technology', 'Life Sciences'],
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'George Petrocheilos', title: 'Co-Founder & Managing Partner' },
      { name: 'Jacob Vogelstein', title: 'Co-Founder & Managing Partner' }
    ]
  },
  {
    id: 'inv-innerloop',
    canonicalName: 'Inner Loop Capital',
    investorTypes: ['Venture Capital'],
    website: 'https://innerloopcap.com',
    description: 'Seed-stage venture firm investing in cybersecurity, cloud infrastructure, and data analytics.',
    headquarters: 'Baltimore, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 78,
    stages: ['Pre-Seed', 'Seed'],
    sectors: ['Cybersecurity', 'Cloud Infrastructure', 'Data Analytics', 'AI'],
    initialCheckMin: 250000,
    initialCheckMax: 1000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Justin Label', title: 'Managing Director' }
    ]
  },
  {
    id: 'inv-boulder',
    canonicalName: 'Boulder Ventures',
    investorTypes: ['Venture Capital'],
    website: 'https://boulderventures.com',
    description: 'Venture capital firm investing in early-stage IT and life sciences companies in Colorado and the Mid-Atlantic.',
    headquarters: 'Boulder, CO / Chevy Chase, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 81,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['IT', 'Life Sciences'],
    initialCheckMin: 1000000,
    initialCheckMax: 5000000,
    leadPreference: 'Flexible',
    partners: [
      { name: 'Peter Grubstein', title: 'Founder & Managing Director' }
    ]
  },
  {
    id: 'inv-bluventure',
    canonicalName: 'Blu Venture Investors',
    investorTypes: ['Venture Capital'],
    website: 'https://bluventureinvestors.com',
    description: 'Early-stage venture capital firm focusing on cyber, defense, and enterprise software.',
    headquarters: 'Vienna, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 84,
    stages: ['Seed', 'Series A'],
    sectors: ['Cybersecurity', 'Defense', 'Enterprise Software'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'J.S. Gamble', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-lockheed',
    canonicalName: 'Lockheed Martin Ventures',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://lockheedmartin.com/ventures',
    description: 'Corporate venture capital arm of Lockheed Martin, investing in strategic dual-use and defense technologies.',
    headquarters: 'Bethesda, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 91,
    stages: ['Seed', 'Series A', 'Series B'],
    sectors: ['Defense', 'Aerospace', 'Dual-use', 'AI', 'Autonomy'],
    leadPreference: 'Follower',
    partners: [
      { name: 'Chris Moran', title: 'Vice President & General Manager' }
    ]
  },
  {
    id: 'inv-capitalone',
    canonicalName: 'Capital One Ventures',
    investorTypes: ['Corporate Venture Capital'],
    website: 'https://capitaloneventures.com',
    description: 'Strategic investor focused on enterprise tech, data, cybersecurity, and fintech.',
    headquarters: 'McLean, VA',
    activeDeploymentClassification: 'Active',
    activityScore: 87,
    stages: ['Series A', 'Series B', 'Growth'],
    sectors: ['Fintech', 'Cybersecurity', 'Data', 'Enterprise Tech'],
    leadPreference: 'Flexible',
    partners: [
      { name: 'Jaidev Shergill', title: 'Managing Partner' }
    ]
  },
  {
    id: 'inv-jmi',
    canonicalName: 'JMI Equity',
    investorTypes: ['Growth Equity'],
    website: 'https://jmi.com',
    description: 'Growth equity firm focused on investing in leading software companies.',
    headquarters: 'Baltimore, MD',
    activeDeploymentClassification: 'Active',
    activityScore: 94,
    stages: ['Growth', 'Buyout'],
    sectors: ['Enterprise Software', 'B2B SaaS'],
    initialCheckMin: 15000000,
    initialCheckMax: 100000000,
    leadPreference: 'High (Lead / Co-Lead)',
    partners: [
      { name: 'Harry Gruner', title: 'Founder & Managing General Partner' }
    ]
  }
];
