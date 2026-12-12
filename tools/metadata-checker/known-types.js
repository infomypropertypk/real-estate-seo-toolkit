// Schema.org types the metadata checker recognises without comment. A type outside this list is
// reported as a notice (not an error) so you can confirm it exists at https://schema.org/.
// The list favours types used on real estate portals and common site-wide markup.

export const KNOWN_SCHEMA_TYPES = new Set([
  // Core and page types
  'Thing', 'CreativeWork', 'WebPage', 'WebSite', 'WebPageElement', 'CollectionPage', 'ItemPage',
  'AboutPage', 'ContactPage', 'FAQPage', 'QAPage', 'SearchResultsPage', 'ProfilePage',
  'Article', 'BlogPosting', 'NewsArticle', 'Report', 'HowTo', 'HowToStep', 'HowToSection',
  'Question', 'Answer', 'Dataset', 'Map', 'SiteNavigationElement', 'WPHeader', 'WPFooter',
  'ImageObject', 'VideoObject', 'MediaObject', 'Photograph', 'ImageGallery', 'VideoGallery',
  // Organisations and people
  'Organization', 'Corporation', 'NGO', 'LocalBusiness', 'ProfessionalService', 'RealEstateAgent',
  'HomeAndConstructionBusiness', 'GeneralContractor', 'FinancialService', 'InsuranceAgency',
  'LegalService', 'AccountingService', 'EmploymentAgency', 'Person', 'Brand', 'ContactPoint',
  'PostalAddress', 'OpeningHoursSpecification', 'EducationalOrganization',
  // Places and accommodation
  'Place', 'Accommodation', 'Apartment', 'House', 'SingleFamilyResidence', 'Room', 'Suite',
  'Residence', 'ApartmentComplex', 'GatedResidenceCommunity', 'Landform', 'City', 'State',
  'Country', 'AdministrativeArea', 'GeoCoordinates', 'GeoShape', 'TouristAttraction',
  'CivicStructure', 'Park', 'School', 'Hospital', 'ShoppingCenter', 'Mosque', 'PlaceOfWorship',
  'Airport', 'TrainStation', 'BusStation', 'LodgingBusiness', 'Hotel', 'Store', 'Restaurant',
  'Floorplan', 'LocationFeatureSpecification',
  // Listings, offers and values
  'RealEstateListing', 'Offer', 'AggregateOffer', 'Demand', 'PriceSpecification',
  'UnitPriceSpecification', 'CompoundPriceSpecification', 'MonetaryAmount', 'QuantitativeValue',
  'PropertyValue', 'Product', 'Service', 'Rating', 'AggregateRating', 'Review',
  'LoanOrCredit', 'MortgageLoan', 'Audience', 'DefinedTerm', 'Language', 'Duration',
  // Lists and navigation
  'BreadcrumbList', 'ItemList', 'ListItem',
  // Actions
  'Action', 'SearchAction', 'EntryPoint', 'ReadAction', 'ViewAction', 'ContactAction',
  // Apps
  'SoftwareApplication', 'WebApplication', 'MobileApplication',
  // Events
  'Event', 'VirtualLocation',
]);
