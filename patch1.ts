export const getBannerProps = (gtmModel: string, activeView: 'B2B' | 'B2C') => {
  if (gtmModel === 'B2C') {
    return {
      title: 'Consumer Intelligence Directory',
      subtitle: 'Targeted prospective consumers dynamically evaluated against your calibrated B2C profile.',
      tag: 'B2C Consumer Intelligence'
    };
  } else if (gtmModel === 'Hybrid') {
    return {
      title: 'Customer & Account Directory',
      subtitle: 'Targeted prospective accounts and consumers evaluated against your calibrated Hybrid profile.',
      tag: 'Hybrid Go-To-Market Intelligence'
    };
  }
  return {
    title: 'Enterprise Customer Account Directory',
    subtitle: "Targeted prospective enterprise and mid-market accounts dynamically evaluated against your company's calibrated Ideal Customer Profile (ICP).",
    tag: 'B2B Account Intelligence'
  };
};
