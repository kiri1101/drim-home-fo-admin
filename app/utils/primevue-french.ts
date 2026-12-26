const month = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', month: 'long' })
const weekday = new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', weekday: 'long' })

const monthNames = Array.from({ length: 12 }, (_, index) => month.format(Date.UTC(2023, index, 1)))
const dayNames = Array.from({ length: 7 }, (_, index) => weekday.format(Date.UTC(2023, 0, 1 + index)))

export const FRENCH = {
  monthNames,
  monthNamesShort: monthNames,
  dayNames,
  dayNamesShort: dayNames.map(name => name.slice(0, 3)),
  dayNamesMin: dayNames.map(name => name.slice(0, 2)),
  firstDayOfWeek: 1,
  dateFormat: 'd MM yy',
  chooseDate: 'Choisir une date',
  chooseMonth: 'Choisir le mois',
  chooseYear: 'Choisir l’année',
  prevMonth: 'Mois précédent',
  nextMonth: 'Mois suivant',
  prevYear: 'Année précédente',
  nextYear: 'Année suivante',
  prevDecade: 'Dix ans plus tôt',
  nextDecade: 'Dix ans plus tard',
  today: 'Aujourd’hui',
  clear: 'Effacer',
}
