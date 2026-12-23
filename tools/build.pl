# Raw Wikipedia infoboxes + Wikidata -> tools/raw/players.json. Run from the project root.
# A spell is "exact" only if every season it could touch was a Premier League season for that club,
# because infobox totals cover all league football, including the lower divisions.
use strict; use warnings; use utf8; use JSON::PP; use Unicode::Normalize;
binmode STDOUT,':utf8'; binmode STDERR,':utf8';
sub slurp { open my $f,'<:raw',$_[0] or die "$_[0]: $!"; local $/; decode_json(<$f>) }
sub rd { slurp($_[0])->{results}{bindings} }
my %short=('AFC Bournemouth'=>'Bournemouth','Brighton & Hove Albion'=>'Brighton','Wolverhampton Wanderers'=>'Wolves','West Bromwich Albion'=>'West Brom','Tottenham Hotspur'=>'Tottenham','Queens Park Rangers'=>'QPR','Manchester United'=>'Man United','Manchester City'=>'Man City','Newcastle United'=>'Newcastle','West Ham United'=>'West Ham','Nottingham Forest'=>"Nott'm Forest",'Sheffield Wednesday'=>'Sheff Wed','Sheffield United'=>'Sheff United','Blackburn Rovers'=>'Blackburn','Bolton Wanderers'=>'Bolton','Leicester City'=>'Leicester','Leeds United'=>'Leeds','Norwich City'=>'Norwich','Coventry City'=>'Coventry','Stoke City'=>'Stoke','Swansea City'=>'Swansea','Hull City'=>'Hull','Cardiff City'=>'Cardiff','Birmingham City'=>'Birmingham','Bradford City'=>'Bradford','Charlton Athletic'=>'Charlton','Wigan Athletic'=>'Wigan','Oldham Athletic'=>'Oldham','Derby County'=>'Derby','Ipswich Town'=>'Ipswich','Swindon Town'=>'Swindon','Luton Town'=>'Luton','Huddersfield Town'=>'Huddersfield');
my (%pl,%club);
sub cname { my $n=shift; $n=~s/_/ /g; $n=~s/\s*A?\.?F\.?C\.?$//i; $short{$n}//$n }
for (@{rd('tools/raw/seasons.json')}) { my $n=cname($_->{clubLabel}{value}); $pl{$n}{$_->{year}{value}}=1; $club{$n}=1; }
my ($sec,$min,$hr,$dd,$mm,$yy)=localtime; my $SEASON=$yy+1900-($mm+1<8?1:0); # e.g. 2026 for 2026-27
{ open my $f,"<:utf8","tools/raw/seasons_extra.tsv" or die "run fetch_seasons.sh first"; while(<$f>){chomp; my ($y,$c)=split /\t/; $pl{cname($c)}{$y}=1; $club{cname($c)}=1} }
my (%wd,%id);
for (@{rd('tools/raw/titles.json')}) { my ($q)=$_->{p}{value}=~/(Q\d+)$/; $id{$_->{title}{value}}=$q }
if (-s "tools/raw/undated.json") { for (@{rd("tools/raw/undated.json")}) { my ($q)=$_->{p}{value}=~/(Q\d+)$/; $id{$_->{title}{value}}=$q; $wd{$q}{links}=$_->{links}{value} } }
for my $f (glob 'tools/raw/Q*.json') { for my $r (@{rd($f)}) { my ($q)=$r->{p}{value}=~/(Q\d+)$/; $wd{$q}{links}=$r->{links}{value}; $wd{$q}{nat}{$r->{nat}{value}}=1 if $r->{nat}; $wd{$q}{sn}{$r->{sportnat}{value}}=1 if $r->{sportnat}; } }
sub plain { my $t=shift//''; $t=~s/<!--.*?-->//gs; $t=~s/<ref[^>]*\/>//g; $t=~s/<ref.*?<\/ref>//gs; $t=~s/\{\{0\|?\d*\}\}//g; $t=~s/\{\{(?:nowrap|nobr|nobold|hlist|ubl|plainlist)\|(.*?)\}\}/$1/gi; $t=~s/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/$1/g; $t=~s/\{\{[^{}]*\}\}//g; $t=~s/<[^>]+>/ /g; $t=~s/'''?//g; $t=~s/&nbsp;/ /g; $t=~s/&ndash;/–/g; $t=~s/\s+/ /g; $t=~s/^ | $//g; $t }
sub grp { my $p=lc shift; my @g; for (split /,|\/|;| and /,$p) { my $g=/goal/?'GK':/midfield|playmaker|wing half/?'MF':/winger|forward|striker/?'FW':/back|defen|sweeper/?'DF':undef; push @g,$g if $g && !grep{$_ eq $g}@g } @g }
my (%seen,@out,%n);
for my $f (glob 'tools/raw/wiki/*.json') {
  my $q=slurp($f)->{query}; my %from=map{$_->{to}=>$_->{from}}@{$q->{redirects}||[]};
  for my $pg (@{$q->{pages}||[]}) {
    next unless $pg->{revisions}; my $t=$pg->{title}; next if $seen{$t}++; $n{pages}++;
    my $q=$id{$t}//$id{($from{$t}//'')} or next; my $x=$pg->{revisions}[0]{slots}{main}{content}; my %i;
    $x=~s{national_(team|years|caps|goals)(\d)}{national$1$2}g; # spelling variant of the same fields
    $x=~s{\|\s*((?:(?:national)?(?:years|clubs|caps|goals)|nationalteam)\d+\s*=)}{\n| $1}g; # some infoboxes put a whole row on one line
    while ($x=~/^\s*\|\s*([a-z_]+\d*)\s*=[ \t]*(.*?)\s*$/gmi) { my ($k,$v)=(lc $1,$2); $i{$k}=$v unless length($i{$k}//"") }
    my @s; my $all=1; my $any=0;
    for my $k (1..40) { my $c=$i{"clubs$k"}; next unless defined $c && $c=~/\S/;
      my ($link)=$c=~/\[\[([^|\]]+)/; $link//=plain($c); my $n=cname($link); next unless $club{$n};
      my $y=plain($i{"years$k"}); my @y=$y=~/(\d{4})/g; next unless @y; my ($a,$b)=@y[0,-1]; my $cur=$y=~/[–-]\s*$/; $b=$SEASON if $cur;
      $b="$1$2" if !$cur && @y==1 && $y=~/^(\d\d)\d\d\s*[–-]\s*(\d\d)$/;
      next if $b<1992 || ($t eq "Alan Shearer" && $n eq "Southampton"); # Shearer left Southampton before the first PL season
      my $last=$b-1<$a?$a:$b-1; unless (grep{$pl{$n}{$_}}$a..$last) { $all=0 unless (plain($i{"caps$k"})=~/^0\b/); next } # could still hide PL games, so no career total 
      my ($ap)=plain($i{"caps$k"})=~/(\d+)/; my ($g)=plain($i{"goals$k"})=~/(\d+)/;
      my $exact=!grep{!$pl{$n}{$_}}($a-1)..$b;
      $exact=1 if $t eq 'Alan Shearer' && $n eq 'Blackburn'; # hand-checked: joined July 1992, 112 PL goals
      next if defined $g && defined $ap && $g>$ap+5 && $ap<50 or (defined $g && defined $ap && $ap>0 && $g>$ap); # vandalised or youth figures
      $any=1; $all=0 unless $exact && defined $ap && defined $g;
      push @s,{c=>$n,a=>$a+0,b=>$cur?JSON::PP::null:$b+0,ap=>defined $ap?$ap+0:JSON::PP::null,g=>defined $g?$g+0:JSON::PP::null,x=>$exact?1:0,l=>($c=~/loan/i?1:0)};
    }
    next unless grep{$_->{ap}} @s; my @g=grp(plain($i{position})); next unless @g;
    my $nat; for my $k (reverse 1..12) { my $raw=$i{"nationalteam$k"}//""; my $v=plain($raw); next unless $v; my ($lt)=$raw=~/\[\[([^|\]]+?)(?: men's)? national (?:football|soccer|association football) team/; $v=$lt if $lt && $v!~/U-?\d\d|olympic|\bB\b|\bXI\b/i;
      next if $v=~/Sardinia|Asturias|Matabeleland|Martinique|French Guiana|Guadeloupe|Football League|\bSFA\b|arena|indoor|Padania/i; next if $v=~/Basque|Euskal|Catalonia|Galicia|Andalusia|Brittany|Corsica|Great Britain|Community/i; next if $v=~/U-?\d\d|under|olympic|\bB\b|\bXI\b|futsal|beach|youth|amateur|schoolboy|\bC\b/i; $v=~s/\s*\(.*//; $nat=$v; last }
    if(!$nat){ for my $k (reverse 1..12) { my $v=plain($i{"nationalteam$k"}); if ($v=~/^([A-Z][A-Za-z .&-]*?)\s+(?:U-?\d\d|Under|B\b|C\b|Schoolboys|Youth)/) { $nat=$1; last } } }
    if(!$nat && $x=~/\{\{short description\|\s*(English|Scottish|Welsh|Northern Irish|Irish|French|Spanish|Dutch|German|Italian|Portuguese|Brazilian|Argentine)\b(?!-)/i) { $nat={english=>"England",scottish=>"Scotland",welsh=>"Wales","northern irish"=>"Northern Ireland",irish=>"Republic of Ireland",french=>"France",spanish=>"Spain",dutch=>"Netherlands",german=>"Germany",italian=>"Italy",portuguese=>"Portugal",brazilian=>"Brazil",argentine=>"Argentina"}->{lc $1} }
    if(!$nat){ my @c=keys %{$wd{$q}{sn}||{}}; @c=grep{!/United Kingdom/}keys %{$wd{$q}{nat}||{}} unless @c; $nat=$c[0] if @c==1; }
    (my $name=$t)=~s/ \(.*\)$//;
    if($nat){ $nat=~s{^Kingdom of (?:the )?(Netherlands|Denmark)$}{$1}; $nat=~s{^People's Republic of China$}{China}; $nat=~s{\s*(?:\{\{|/).*}{}; $nat=~s{ men's$}{}; $nat={"East Germany"=>"Germany","West Germany"=>"Germany","China PR"=>"China","DR Congo"=>"Democratic Republic of the Congo","Congo DR"=>"Democratic Republic of the Congo","Congo"=>"Republic of the Congo","Macedonia"=>"North Macedonia","The Gambia"=>"Gambia","FR Yugoslavia"=>"Serbia","Yugoslavia"=>"Serbia","Serbia and Montenegro"=>"Serbia","Türkiye"=>"Turkey","USA"=>"United States","Czechia"=>"Czech Republic","Korea Republic"=>"South Korea","Côte d'Ivoire"=>"Ivory Coast"}->{$nat}//$nat; $nat=~s{^West Germany$}{Germany}; $nat=~s{^Granada$}{Grenada}; $nat=~s{^\s+|\s+$}{}g; $nat="South Africa" if $nat eq "South African"; undef $nat if $nat=~/Football League|United Kingdom|Euskal|Basque|Catalonia/ }
    my %p=(t=>$t,n=>$name,k=>($wd{$q}{links}//8)+0,p=>\@g,s=>\@s); $p{c}=$nat if $nat; 
    my ($A,$G)=(0,0); if($all){$A+=$_->{ap},$G+=$_->{g} for @s; $p{A}=$A;$p{G}=$G}
    $n{total}++ if $all; $n{nat}++ if $nat; $n{spells}+=@s; $n{exact}+=grep{$_->{x}}@s; push @out,\%p;
  } }
# Sourced career totals for the 100-goal club: fills the ones withheld above, and checks the ones we computed.
my %ttl; my @rows=split /^\|-.*$/m, slurp("tools/raw/club100.json")->{query}{pages}[0]{revisions}[0]{slots}{main}{content}; my %h100;
for (@rows) { next unless /data-sort-value=.*?\[\[([^|\]]+)/; my $who=$1; my $r=$_; $r=~s{<ref.*?(?:</ref>|/>)}{}gs; $r=~s{''+}{}g; my @num=$r=~/^\|\s*(?:[^|\n]*\|)?\s*(\d+)\s*(?:\{\{.*)?$/mg; @num=@num[-2,-1] if @num>2; $h100{$who}=[@num[0,1]] if @num>=2 }
for my $p (@out) { my $t=delete $p->{t}; $ttl{0+$p}=$t; my $v=$h100{$t} or next; if (defined $p->{G}) { print "100 club ",($p->{G}==$v->[0]&&$p->{A}==$v->[1]?"agrees":"DIFFERS"),": $t ours $p->{G}/$p->{A} list $v->[0]/$v->[1]\n" } else { $p->{G}=$v->[0]+0; $p->{A}=$v->[1]+0; print "100 club filled: $t $v->[0]/$v->[1]\n" } }
@out=sort{$b->{k}<=>$a->{k}||$a->{n} cmp $b->{n}}@out;
my %dup; $dup{$_->{n}}++ for @out; for(@out){ $_->{n}.=" ($_->{s}[0]{c})" if $dup{$_->{n}}>1 }
{ open my $f,">:utf8","tools/raw/names.tsv" or die; print $f "$ttl{0+$_}\t$_->{n}\n" for @out }
my $js=JSON::PP->new->utf8->canonical; open my $o,">:raw","tools/raw/players.json" or die;
print $o "[\n",join(",\n",map{ my %r=%$_; $r{s}=[map{[@{$_}{qw(c a b ap g x)}]}@{$_->{s}}]; $js->encode(\%r) }@out),"\n]\n"; close $o;
print scalar(@out)," players; ",join(', ',map{"$_ $n{$_}"}sort keys %n),"\n";
my %h=map{$_->{n}=>$_}@out; for(split /\|/,'Alan Shearer|Thierry Henry|Wayne Rooney|Frank Lampard|Harry Kane|Andy Cole|Sergio Agüero|Robbie Fowler|Michael Owen|Les Ferdinand|Jermain Defoe|Robbie Keane|Gareth Barry|Mohamed Salah|Erling Haaland|Petr Čech|Didier Drogba|Cristiano Ronaldo|Romelu Lukaku|Robin van Persie'){ my $p=$h{$_}; print "$_: ",$p?(($p->{c}//'?')." @{$p->{p}} PL ".($p->{A}//'-')."/".($p->{G}//'-')." | ".join(' ',map{"$_->{c}:$_->{a}-".($_->{b}//'').":".($_->{ap}//'?')."/".($_->{g}//'?').($_->{x}?'':'~')}@{$p->{s}})):'MISSING',"\n" }
