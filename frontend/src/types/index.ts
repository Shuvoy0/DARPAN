export interface QuestionnaireAnswers { location?: string; appearance?: string; sensations?: string[]; change?: string; trigger?: string }
export interface User { id: string; full_name: string; email: string; email_verified: boolean; role: string; consent_version: string | null; consent_accepted_at: string | null; created_at: string }
export interface CaseT { id: string; title: string; body_location: string | null; description: string | null; status: 'active' | 'archived'; created_at: string; updated_at: string; observation_count: number; last_observation_date: string | null; cover_observation_id: string | null }
export interface Observation { id: string; case_id: string; case_title: string | null; observation_date: string; body_location: string | null; symptoms: string | null; original_filename: string | null; quality_status: 'good' | 'warning'; quality_warnings: string[]; width: number | null; height: number | null; created_at: string; image_url: string; thumb_url: string; analysis_id: string | null; analysis_date?: string | null; questionnaire?: QuestionnaireAnswers | null; analysis_status: AnalysisStatus | null }
export type AnalysisStatus = 'queued' | 'processing' | 'completed' | 'failed'
export interface Condition { name: string; supporting_observations: string[]; uncertainty: string }
export interface Region { x: number; y: number; width: number; height: number; description: string }
export interface AnalysisResultData {
  inconclusive: boolean
  image_quality: { overall: string; notes: string[] }
  image_description: string
  visible_features: string[]
  possible_conditions: Condition[]
  alternative_explanations: string[]
  symptoms_information: string | null
  recommendations: string[]
  limitations: string[]
  disclaimer: string
  affected_region: Region | null
  created_at: string
}
export interface AnalysisRecord { id: string; observation_id: string; case_id: string | null; case_title: string | null; observation_date: string | null; status: AnalysisStatus; result: AnalysisResultData | null; error_code: string | null; error_message: string | null; created_at: string; completed_at: string | null }
export interface ProgressionData { case: { id: string; title: string; body_location: string | null }; observations: (Observation & { brightness: number | null; sharpness: number | null })[]; per_month: { month: string; count: number }[]; measurements_available: boolean; measurements_note: string }
export interface Comparison { from_features?: string[]; to_features?: string[]; from: Observation; to: Observation; days_between: number; method_version: string; label: string; comparable: boolean; warnings: string[]; whole_image_colour_shift_rgb: number[] | null; brightness_ratio?: number; sharpness_ratio?: number; trend_label: null; note: string }
export interface HealthInfo { status: string; database: boolean; storage: string }
