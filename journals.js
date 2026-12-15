/* 期刊清单 —— 所有 OpenAlex Source ID 均于 2026-12-14 通过官方 Sources API 逐条核实。
   on: true 表示默认勾选；与大气/气候/环境直接相关的期刊默认开启，
   生物医学类子刊默认关闭，可在界面中自行勾选。
*/
window.SCI_JOURNAL_GROUPS = [
  {
    id: "nature",
    label: "Nature 及子刊",
    color: "#1B7A5A",
    hint: "Nature Portfolio：综合刊与地球、气候、环境类子刊",
    journals: [
      { id: "S137773608", name: "Nature", issn: "0028-0836", on: true },
      { id: "S183584863", name: "Nature Climate Change", issn: "1758-678X", on: true },
      { id: "S48977010", name: "Nature Geoscience", issn: "1752-0894", on: true },
      { id: "S64187185", name: "Nature Communications", issn: "2041-1723", on: true },
      { id: "S4210188283", name: "Nature Sustainability", issn: "2398-9629", on: true },
      { id: "S4210178125", name: "Nature Reviews Earth & Environment", issn: "2662-138X", on: true },
      { id: "S2764884935", name: "Nature Ecology & Evolution", issn: "2397-334X", on: true },
      { id: "S4210224503", name: "npj Climate and Atmospheric Science", issn: "2397-3722", on: true },
      { id: "S4210221880", name: "Communications Earth & Environment", issn: "2662-4435", on: true },
      { id: "S4387286383", name: "Nature Water", issn: "2731-6084", on: true },
      { id: "S4390297069", name: "Nature Cities", issn: "2731-9997", on: true },
      { id: "S4392228751", name: "npj Natural Hazards", issn: "2948-2100", on: true },
      { id: "S2764494557", name: "Nature Astronomy", issn: "2397-3366", on: false },
      { id: "S156274416", name: "Nature Physics", issn: "1745-2473", on: false },
      { id: "S196734849", name: "Scientific Reports", issn: "2045-2322", on: false }
    ]
  },
  {
    id: "science",
    label: "Science 及子刊",
    color: "#C8102E",
    hint: "AAAS Science 家族期刊",
    journals: [
      { id: "S3880285", name: "Science", issn: "0036-8075", on: true },
      { id: "S2737427234", name: "Science Advances", issn: "2375-2548", on: true },
      { id: "S155937366", name: "Science Signaling", issn: "1945-0877", on: false },
      { id: "S24207032", name: "Science Translational Medicine", issn: "1946-6234", on: false },
      { id: "S2764653179", name: "Science Immunology", issn: "2470-9468", on: false },
      { id: "S4210213233", name: "Science Robotics", issn: "2470-9476", on: false }
    ]
  },
  {
    id: "pnas",
    label: "PNAS",
    color: "#1A3A6B",
    hint: "Proceedings of the National Academy of Sciences",
    journals: [
      { id: "S125754415", name: "PNAS", issn: "0027-8424", on: true }
    ]
  },
  {
    id: "atmos",
    label: "大气科学高影响力期刊",
    color: "#7B4BC4",
    hint: "大气、气候、地球系统领域主流高影响力 SCI 期刊",
    journals: [
      { id: "S162708223", name: "Atmospheric Chemistry and Physics", issn: "1680-7316", on: true },
      { id: "S36624081", name: "Geophysical Research Letters", issn: "0094-8276", on: true },
      { id: "S207178839", name: "JGR: Atmospheres", issn: "0148-0227", on: true },
      { id: "S129102366", name: "Reviews of Geophysics", issn: "0096-1043", on: true },
      { id: "S131264402", name: "Journal of the Atmospheric Sciences", issn: "0022-4928", on: true },
      { id: "S80591372", name: "Journal of Climate", issn: "0894-8755", on: true },
      { id: "S93478396", name: "Climate Dynamics", issn: "0930-7575", on: true },
      { id: "S139338987", name: "Environmental Research Letters", issn: "1748-9326", on: true },
      { id: "S4210198353", name: "Atmospheric Environment", issn: "1352-2310", on: true },
      { id: "S171488675", name: "Atmospheric Research", issn: "0169-8095", on: true },
      { id: "S86852077", name: "Science of The Total Environment", issn: "0048-9697", on: true },
      { id: "S163739988", name: "Earth System Dynamics", issn: "2190-4987", on: true },
      { id: "S60406085", name: "Geoscientific Model Development", issn: "1991-959X", on: true },
      { id: "S70769875", name: "Atmospheric Measurement Techniques", issn: "1867-1381", on: true },
      { id: "S70522100", name: "Q. J. R. Meteorological Society", issn: "0035-9009", on: true },
      { id: "S140302479", name: "Bull. American Meteorological Society", issn: "0003-0007", on: true },
      { id: "S4210178013", name: "Weather and Climate Dynamics", issn: "2698-4016", on: true },
      { id: "S103097414", name: "Aerosol and Air Quality Research", issn: "1680-8584", on: true },
      { id: "S2764782578", name: "Earth's Future", issn: "2328-4277", on: true },
      { id: "S74970393", name: "Global Change Biology", issn: "1354-1013", on: true },
      { id: "S89108927", name: "J. Applied Meteorology and Climatology", issn: "1558-8424", on: true },
      { id: "S90791864", name: "Monthly Weather Review", issn: "0027-0644", on: true },
      { id: "S165886213", name: "Atmospheric Science Letters", issn: "1530-261X", on: true },
      { id: "S151760321", name: "Weather, Climate, and Society", issn: "1948-8327", on: true }
    ]
  }
];
