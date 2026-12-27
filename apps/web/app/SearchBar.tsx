export default function SearchBar() {
  return (
    <form className="searchBar" action="/search" method="get">
      <label>Near<select name="anchor" defaultValue="monash-clayton">
        <option value="monash-clayton">Monash Clayton</option><option value="monash-caulfield">Monash Caulfield</option>
        <option value="unimelb-parkville">UniMelb Parkville</option><option value="rmit-city">RMIT City</option>
        <option value="deakin-burwood">Deakin Burwood</option><option value="latrobe-bundoora">La Trobe Bundoora</option>
        <option value="swinburne-hawthorn">Swinburne Hawthorn</option><optgroup label="Work and hospital"><option value="melbourne-cbd">Melbourne CBD (work)</option><option value="docklands-work">Docklands (work)</option><option value="monash-health-clayton">Monash Health Clayton</option><option value="box-hill-hospital">Box Hill Hospital</option></optgroup></select></label>
      <label>Suburb or stop<input name="q" placeholder="Clayton, Huntingdale…" /></label>
      <label>Listing type<select name="type" defaultValue="any">
        <option value="any">Any type</option><option value="room">Room</option><option value="sublet">Sublet</option>
        <option value="lease_transfer">Lease transfer</option><option value="homestay">Spare room / homestay</option></select></label>
      <label>Max per week<select name="max" defaultValue="">
        <option value="">Any budget</option><option value="250">Up to $250</option>
        <option value="300">Up to $300</option><option value="400">Up to $400</option><option value="500">Up to $500</option></select></label>
      <button type="submit">Search</button>
      <details className="refine"><summary>Refine</summary>
        <label>Move in by<input type="date" name="availableBy" /></label>
      </details>
    </form>
  );
}
